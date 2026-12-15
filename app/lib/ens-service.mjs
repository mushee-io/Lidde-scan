import {configuration,createResolver} from "./lidde-ens.mjs";
let service=null,identity="";
const allowed=new Set(["eth_chainId","eth_getBlockByNumber","eth_call"]);
export async function resolveEns(query){
 const cfg=configuration();
 if(!cfg)return {status:"disabled",message:"LIDDE ENS is not activated on this explorer."};
 const url=process.env.VERY_RPC_URL||"https://rpc.verylabs.io";
 const key=JSON.stringify([cfg,url]);
 if(!service||identity!==key){
  async function rpc(method,params=[]){
   if(!allowed.has(method))throw Error("Read-only RPC");
   const r=await fetch(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params}),cache:"no-store",signal:AbortSignal.timeout(5000)});
   if(!r.ok)throw Error("ENS RPC unavailable");
   const j=await r.json();if(j.error||j.result==null)throw Error("ENS RPC unavailable");return j.result;
  }
  service=createResolver({...cfg,rpc});identity=key;
 }
 return service.resolve(query);
}
