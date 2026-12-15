import {configuration,createResolver} from "./lidde-ens.mjs";
let service=null,identity="";
const allowed=new Set(["eth_chainId","eth_getBlockByNumber","eth_call","eth_getCode"]);
let inFlight=0;const MAX_IN_FLIGHT=8;
async function boundedJson(r){const reader=r.body?.getReader();if(!reader)throw Error("Empty RPC response");let size=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>131072)throw Error("RPC response too large");chunks.push(value);}return JSON.parse(Buffer.concat(chunks).toString("utf8"));}finally{await reader.cancel().catch(()=>{});}}
export async function resolveEns(query){
 const cfg=configuration();
 if(!cfg)return {status:"disabled",message:"LIDDE ENS is not activated on this explorer."};
 const url=process.env.VERY_RPC_URL||"https://rpc.verylabs.io";
 const endpoint=new URL(url);if(endpoint.protocol!=="https:"||endpoint.username||endpoint.password)throw Error("ENS RPC configuration invalid");
 const key=JSON.stringify([cfg,url]);
 if(!service||identity!==key){
  async function rpc(method,params=[]){
   if(!allowed.has(method))throw Error("Read-only RPC");
   const r=await fetch(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
   if(!r.ok)throw Error("ENS RPC unavailable");
   const j=await boundedJson(r);if(j.error||j.result==null)throw Error("ENS RPC unavailable");return j.result;
  }
  service=createResolver({...cfg,rpc});identity=key;
 }
 if(inFlight>=MAX_IN_FLIGHT)throw Error("ENS lookup capacity reached");
 inFlight++;try{return await service.resolve(query);}finally{inFlight--;}
}
