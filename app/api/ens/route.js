import {parseQuery} from "../../lib/lidde-ens.mjs";
import {resolveEns} from "../../lib/ens-service.mjs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store"};
export async function GET(req){
 const q=new URL(req.url).searchParams.get("q");
 if((q?.length??0)>128)return Response.json({status:"invalid",error:"Query too long"},{status:400,headers});
 try{parseQuery(q);}catch(e){return Response.json({status:"invalid",error:e.message},{status:400,headers});}
 try{return Response.json(await resolveEns(q),{headers});}
 catch{return Response.json({status:"unavailable",error:"LIDDE ENS lookup unavailable. Try again later."},{status:503,headers});}
}
