import {createHash} from "node:crypto";
// Read-only Phase VI client. No signer, wallet or write RPC methods.
const ZERO="0x"+"0".repeat(40);
const ADDRESS=/^0x[0-9a-f]{40}$/i;
const NAME=/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]\.very$/;
const HEX=/^0x[0-9a-f]*$/i;
export const SELECTORS=Object.freeze({namespaceActive:"d9c8cb2e",nodeFor:"864ce5e1",ownerOf:"7dd56411",addr:"3b3b57de",leases:"1839a5a3",reverseName:"c640c4e3",reserved:"92698814",available:"aeb8ce9b"});
const GRACE=30*86400;
const word=n=>BigInt(n).toString(16).padStart(64,"0");
function requireHex(x,n){if(typeof x!=="string"||!HEX.test(x)||(n!=null&&x.length!==2+n*2))throw Error("Malformed ENS ABI data");return x.slice(2).toLowerCase();}
function uint(x){return BigInt("0x"+requireHex(x,32));}
function bool(x){const n=uint(x);if(n>1n)throw Error("Invalid ABI boolean");return n===1n;}
function address(x){const s=requireHex(x,32);if(!/^0{24}/.test(s))throw Error("Invalid ABI address");return "0x"+s.slice(24);}
function stringArg(s){const h=Buffer.from(s,"utf8").toString("hex");return word(32)+word(h.length/2)+h.padEnd(Math.ceil(h.length/64)*64,"0");}
function stringResult(x){const h=requireHex(x);if(h.length<128||h.length%64!==0||BigInt("0x"+h.slice(0,64))!==32n)throw Error("Invalid ABI string");const n=BigInt("0x"+h.slice(64,128));if(n>68n||h.length!==128+Math.ceil(Number(n)/32)*64)throw Error("Invalid ABI string length");const end=128+Number(n)*2;if(!/^0*$/.test(h.slice(end)))throw Error("Invalid ABI padding");return new TextDecoder("utf-8",{fatal:true}).decode(Buffer.from(h.slice(128,end),"hex"));}
function leaseResult(x){const h=requireHex(x,96),expires=uint("0x"+h.slice(64,128));if(expires>8640000000000n)throw Error("Invalid lease timestamp");return {registrant:address("0x"+h.slice(0,64)),expires:Number(expires),record:address("0x"+h.slice(128))};}
export function parseQuery(q){const value=String(q??"").trim();if(ADDRESS.test(value))return {type:"address",value:value.toLowerCase()};if(NAME.test(value))return {type:"name",value};throw Error("Enter a canonical lowercase .very name or 0x address.");}
export function isNameQuery(q){return /\.very$/i.test(String(q??"").trim());}
export function configuration(env=process.env){if(env.LIDDE_ENS_ENABLED!=="true")return null;const registrar=env.LIDDE_ENS_REGISTRAR;if(!ADDRESS.test(registrar??"")||registrar.toLowerCase()===ZERO)throw Error("ENS registrar configuration invalid");const runtimeSha256=env.LIDDE_ENS_RUNTIME_SHA256;if(!/^[0-9a-f]{64}$/.test(runtimeSha256??""))throw Error("Verified ENS runtime hash required");return {chainId:4613,registrar:registrar.toLowerCase(),runtimeSha256};}
function header(b){if(!b||!/^0x[0-9a-f]+$/i.test(b.number??"")||!/^0x[0-9a-f]{64}$/i.test(b.hash??"")||!/^0x[0-9a-f]+$/i.test(b.timestamp??""))throw Error("Invalid chain snapshot");const timestamp=Number(BigInt(b.timestamp));if(!Number.isSafeInteger(timestamp))throw Error("Invalid block time");return {number:b.number,hash:b.hash.toLowerCase(),timestamp};}
export function createResolver({rpc,chainId,registrar,runtimeSha256=null,now=()=>Date.now(),maxEntries=256,ttlMs=10000,maxBlockAgeSeconds=120}){
 if(!ADDRESS.test(registrar)||registrar.toLowerCase()===ZERO)throw Error("Invalid registrar");
 const cache=new Map();
 async function resolve(raw){
  const q=parseQuery(raw);
  if(BigInt(await rpc("eth_chainId",[]))!==BigInt(chainId))throw Error("ENS network mismatch");
  const block=header(await rpc("eth_getBlockByNumber",["latest",false]));
  const wall=Math.floor(now()/1000);
  if(block.timestamp>wall+30||wall-block.timestamp>maxBlockAgeSeconds)throw Error("ENS chain snapshot is stale");
  const key=[chainId,registrar.toLowerCase(),block.hash,q.type,q.value].join(":");
  const cached=cache.get(key);
  if(cached&&cached.until>now()){
   const pinned=header(await rpc("eth_getBlockByNumber",[block.number,false]));
   if(pinned.hash!==block.hash)throw Error("ENS snapshot changed");
   if(cached.until>now())return cached.result;
  }
  if(runtimeSha256){
   const code=await rpc("eth_getCode",[registrar,block.number]);
   if(typeof code!=="string"||!/^0x(?:[0-9a-f]{2})+$/i.test(code)||code.length>49154||createHash("sha256").update(Buffer.from(code.slice(2),"hex")).digest("hex")!==runtimeSha256)throw Error("ENS runtime identity mismatch");
  }
  async function call(method,args=""){return rpc("eth_call",[{to:registrar,data:"0x"+SELECTORS[method]+args},block.number]);}
  if(!bool(await call("namespaceActive")))throw Error("ENS namespace inactive");
  async function forward(name){
   const label=name.slice(0,-5),arg=stringArg(label);
   const node=requireHex(await call("nodeFor",arg),32);
   const [ownerRaw,addrRaw,leaseRaw,reservedRaw,availableRaw]=await Promise.all([call("ownerOf",node),call("addr",node),call("leases",node),call("reserved",node),call("available",arg)]);
   const owner=address(ownerRaw), target=address(addrRaw),lease=leaseResult(leaseRaw),reserved=bool(reservedRaw),available=bool(availableRaw);
   const time=Math.max(block.timestamp,Math.floor(now()/1000));
   if(owner!==ZERO&&(owner!==lease.registrant||target!==lease.record||reserved||available))throw Error("Inconsistent ENS lease");
   if(owner===ZERO&&target!==ZERO)throw Error("Inconsistent ENS resolution");
   let status="unavailable",resolved=null,holder=null;
   if(reserved)status="reserved";
   else if(lease.registrant!==ZERO&&time<lease.expires&&owner!==ZERO){status="registered";resolved=target===ZERO?null:target;holder=owner;}
   else if(lease.registrant!==ZERO&&time<lease.expires+GRACE&&time>=lease.expires)status="grace";
   else if(available)status="available";
   else if(lease.registrant!==ZERO&&time>=lease.expires+GRACE)status="expired";
   return {name,status,address:resolved,owner:holder,expires:lease.registrant===ZERO?null:lease.expires};
  }
  let result;
  if(q.type==="name") result={type:"name",...(await forward(q.value))};
  else{
   const name=stringResult(await call("reverseName",q.value.slice(2).padStart(64,"0")));
   if(!name)result={type:"address",address:q.value,name:null,status:"no-primary",expires:null};
   else{
    if(!NAME.test(name))throw Error("Invalid reverse name");
    const f=await forward(name);
    result=f.status==="registered"&&f.address===q.value&&f.owner===q.value
      ?{type:"address",address:q.value,name,status:"verified",expires:f.expires}
      :{type:"address",address:q.value,name:null,status:"unverified",expires:null};
   }
  }
  // Recheck pinned block after calls to reject a reorg during the lookup.
  const final=header(await rpc("eth_getBlockByNumber",[block.number,false]));
  if(final.hash!==block.hash)throw Error("ENS snapshot changed");
  result={...result,chainId,blockNumber:block.number,blockHash:block.hash,blockTimestamp:block.timestamp};
  let until=now()+ttlMs;
  if(result.expires!=null){
   const boundary=result.status==="grace"?result.expires+GRACE:result.expires;
   if(boundary*1000>now())until=Math.min(until,boundary*1000);
   else if(result.status==="registered"||result.status==="verified")throw Error("ENS lease expired during lookup");
  }
  if(cache.size>=maxEntries)cache.delete(cache.keys().next().value);
  cache.set(key,{until,result:Object.freeze(result)});return result;
 }
 return {resolve,clear:()=>cache.clear()};
}
