import {createHash} from "node:crypto";
// CI-only integration with pinned LIDDE ENS source and disposable local Anvil.
import {readFile} from "node:fs/promises";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {createResolver,SELECTORS} from "../app/lib/lidde-ens.mjs";
const require=createRequire(new URL("../ens-fixture/frontend/package.json",import.meta.url));
const {JsonRpcProvider,Contract,Interface,id,randomBytes,hexlify}=require("ethers");
const p=new JsonRpcProvider("http://127.0.0.1:8545",31337,{staticNetwork:true,cacheTimeout:-1});
try{
 assert.equal(BigInt(await p.send("eth_chainId",[])),31337n);assert.match(await p.send("web3_clientVersion",[]),/anvil/i);
 const {registrar}=JSON.parse(await readFile(new URL("../ens-fixture/frontend/local-config.json",import.meta.url)));
 const artifact=JSON.parse(await readFile(new URL("../ens-fixture/out/LiddeRegistrar.sol/LiddeRegistrar.json",import.meta.url)));
 const iface=new Interface(artifact.abi);
 for(const [method,selector] of Object.entries(SELECTORS))assert.equal(iface.getFunction(method).selector,"0x"+selector);
 const signer=await p.getSigner(0),other=await p.getSigner(1),alice=(await signer.getAddress()).toLowerCase(),bob=(await other.getAddress()).toLowerCase();
 const c=new Contract(registrar,artifact.abi,signer);
 const allowed=new Set(["eth_chainId","eth_getBlockByNumber","eth_call","eth_getCode"]);
 const runtimeSha256=createHash("sha256").update(Buffer.from((await p.getCode(registrar)).slice(2),"hex")).digest("hex");
 let clock=Date.now();
 const r=createResolver({rpc:(method,params)=>{assert.ok(allowed.has(method));return p.send(method,params);},chainId:31337,registrar,runtimeSha256,now:()=>clock,maxBlockAgeSeconds:120});
 async function sync(){const b=await p.send("eth_getBlockByNumber",["latest",false]);clock=Number(BigInt(b.timestamp))*1000;}
 await sync();assert.equal((await r.resolve("alice.very")).status,"available");assert.equal((await r.resolve("admin.very")).status,"reserved");
 const year=365*86400,secret=hexlify(randomBytes(32));
 await (await c.commit(await c.makeCommitment("alice",alice,year,secret))).wait();
 await p.send("evm_increaseTime",[60]);await p.send("evm_mine",[]);
 await (await c.register("alice",year,secret)).wait();
 await (await c.setReverse("alice")).wait();await sync();
 assert.equal((await r.resolve("alice.very")).address,alice);assert.equal((await r.resolve(alice)).name,"alice.very");
 const node=await c.nodeFor("alice");
 await (await c.transfer(node,bob)).wait();await sync();
 assert.equal((await r.resolve(alice)).name,null);assert.equal((await r.resolve("alice.very")).address,null);
 await (await c.connect(other).setAddr(node,bob)).wait();await (await c.connect(other).setReverse("alice")).wait();await sync();
 assert.equal((await r.resolve(bob)).name,"alice.very");
 const lease=await c.leases(node);await p.send("evm_setNextBlockTimestamp",[Number(lease.expires)]);await p.send("evm_mine",[]);await sync();
 assert.equal((await r.resolve("alice.very")).status,"grace");assert.equal((await r.resolve(bob)).name,null);
 await (await c.connect(other).renew("alice",year)).wait();await sync();
 assert.equal((await r.resolve("alice.very")).address,bob);assert.equal((await r.resolve(bob)).name,null);
 console.log("Real registrar ABI, forward/reverse, transfer, expiry and renewal integration passed (local only).");
}finally{await p.destroy();}
