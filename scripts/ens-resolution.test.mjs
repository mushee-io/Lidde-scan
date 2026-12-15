import test from "node:test";
import assert from "node:assert/strict";
import {createResolver,parseQuery,configuration,SELECTORS} from "../app/lib/lidde-ens.mjs";
const alice="0x"+"11".repeat(20),bob="0x"+"22".repeat(20),registrar="0x"+"33".repeat(20),zero="0x"+"00".repeat(20);
const word=n=>BigInt(n).toString(16).padStart(64,"0"),a=x=>x.slice(2).padStart(64,"0"),hex=x=>"0x"+x;
function fixture(){
 let wall=2000000000, stamp=wall, hash="0x"+"ab".repeat(32), number="0x10", expires=wall+100, owner=alice,target=alice,holder=alice,record=alice,reverse="alice.very",reserved=false,available=false,active=true,chain="0x1205",calls=0,reorg=false,fail=false, malformed=false;
 async function rpc(method,params){
  if(method==="eth_chainId")return chain;
  if(method==="eth_getBlockByNumber")return {number,hash:reorg&&params[0]!=="latest"?"0x"+"cd".repeat(32):hash,timestamp:"0x"+stamp.toString(16)};
  assert.equal(method,"eth_call");assert.equal(params[0].to,registrar);assert.equal(params[1],number);calls++;
  if(fail)throw Error("RPC down");
  const s=params[0].data.slice(2,10);
  switch(s){
   case SELECTORS.namespaceActive:return hex(word(active?1:0));
   case SELECTORS.nodeFor:return hex("ef".repeat(32));
   case SELECTORS.ownerOf:return malformed?"0x1234":hex(a(owner));
   case SELECTORS.addr:return hex(a(target));
   case SELECTORS.leases:return hex(a(holder)+word(expires)+a(record));
   case SELECTORS.reserved:return hex(word(reserved?1:0));
   case SELECTORS.available:return hex(word(available?1:0));
   case SELECTORS.reverseName:{const h=Buffer.from(reverse).toString("hex");return hex(word(32)+word(h.length/2)+h.padEnd(Math.ceil(h.length/64)*64,"0"));}
   default:throw Error("Unexpected selector");
  }
 }
 const r=createResolver({rpc,chainId:4613,registrar,now:()=>wall*1000,maxEntries:2});
 return {r,calls:()=>calls,update(x){if("wall"in x)wall=x.wall;if("stamp"in x)stamp=x.stamp;if("hash"in x)hash=x.hash;if("expires"in x)expires=x.expires;if("owner"in x)owner=x.owner;if("target"in x)target=x.target;if("holder"in x)holder=x.holder;if("record"in x)record=x.record;if("reverse"in x)reverse=x.reverse;if("reserved"in x)reserved=x.reserved;if("available"in x)available=x.available;if("active"in x)active=x.active;if("chain"in x)chain=x.chain;if("reorg"in x)reorg=x.reorg;if("fail"in x)fail=x.fail;if("malformed"in x)malformed=x.malformed;}};
}
test("canonical input and disabled-by-default configuration",()=>{assert.deepEqual(parseQuery("alice.very"),{type:"name",value:"alice.very"});assert.equal(parseQuery(alice.toUpperCase().replace("0X","0x")).value,alice);for(const q of ["Alice.very","a.very","a.b.very","abc-.very","a".repeat(64)+".very","https://evil.invalid"])assert.throws(()=>parseQuery(q));assert.equal(configuration({}),null);assert.throws(()=>configuration({LIDDE_ENS_ENABLED:"true"}));assert.throws(()=>configuration({LIDDE_ENS_ENABLED:"true",LIDDE_ENS_REGISTRAR:registrar}));assert.equal(configuration({LIDDE_ENS_ENABLED:"true",LIDDE_ENS_REGISTRAR:registrar,LIDDE_ENS_RUNTIME_SHA256:"a".repeat(64)}).chainId,4613);});
test("forward and verified reverse; bounded same-block cache",async()=>{const f=fixture();const a=await f.r.resolve("alice.very");assert.equal(a.status,"registered");assert.equal(a.address,alice);const n=f.calls();assert.equal(await f.r.resolve("alice.very"),a);assert.equal(f.calls(),n);assert.equal((await f.r.resolve(alice)).status,"verified");f.update({hash:"0x"+"12".repeat(32)});await f.r.resolve("alice.very");assert.ok(f.calls()>n);});
test("reverse refuses mismatched address or holder",async()=>{const f=fixture();f.update({target:bob,record:bob});assert.equal((await f.r.resolve(alice)).status,"unverified");f.update({owner:bob,holder:bob,target:alice,record:alice,hash:"0x"+"12".repeat(32)});assert.equal((await f.r.resolve(alice)).name,null);});
test("wall-clock expiry invalidates cached live name; grace no resolution",async()=>{const f=fixture();f.update({expires:2000000002});assert.equal((await f.r.resolve("alice.very")).status,"registered");f.update({wall:2000000002});const x=await f.r.resolve("alice.very");assert.equal(x.status,"grace");assert.equal(x.address,null);assert.equal((await f.r.resolve(alice)).name,null);});
test("expired lease and released availability",async()=>{const f=fixture();f.update({expires:1900000000,owner:zero,target:zero});assert.equal((await f.r.resolve("alice.very")).status,"expired");f.update({available:true,hash:"0x"+"12".repeat(32)});assert.equal((await f.r.resolve("alice.very")).status,"available");});
test("reserved and unregistered names",async()=>{const f=fixture();f.update({holder:zero,owner:zero,target:zero,record:zero,expires:0,reserved:true});assert.equal((await f.r.resolve("admin.very")).status,"reserved");f.update({reserved:false,available:true,hash:"0x"+"12".repeat(32)});assert.equal((await f.r.resolve("alice.very")).status,"available");});
test("fails closed on wrong chain, stale snapshot, inactive namespace, reorg and RPC failure",async()=>{for(const state of [{chain:"0x1"},{stamp:1999999800},{active:false},{reorg:true},{fail:true},{malformed:true}]){const f=fixture();f.update(state);await assert.rejects(f.r.resolve("alice.very"));}});
test("does not cache failed reads or serve cache across reorg",async()=>{const f=fixture();f.update({fail:true});await assert.rejects(f.r.resolve("alice.very"));f.update({fail:false});await f.r.resolve("alice.very");f.update({hash:"0x"+"12".repeat(32),fail:true});await assert.rejects(f.r.resolve("alice.very"));});
test("empty primary and malformed reverse string",async()=>{const f=fixture();f.update({reverse:""});assert.equal((await f.r.resolve(alice)).status,"no-primary");f.update({reverse:"evil.example",hash:"0x"+"12".repeat(32)});await assert.rejects(f.r.resolve(alice));});

test("cached response is rejected when pinned block reorganizes",async()=>{const f=fixture();await f.r.resolve("alice.very");f.update({reorg:true});await assert.rejects(f.r.resolve("alice.very"),/snapshot changed/);});
test("runtime mismatch fails before ABI calls",async()=>{
 const f=fixture();const resolver=createResolver({chainId:4613,registrar,runtimeSha256:"a".repeat(64),now:()=>2000000000000,rpc:async(m,p)=>m==="eth_getCode"?"0x6000":m==="eth_chainId"?"0x1205":m==="eth_getBlockByNumber"?{number:"0x10",hash:"0x"+"ab".repeat(32),timestamp:"0x77359400"}:Promise.reject(Error("Unexpected call"))});
 await assert.rejects(resolver.resolve("alice.very"),/runtime identity mismatch/);
});
