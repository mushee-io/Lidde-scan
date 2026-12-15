"use client";
import {useEffect,useState} from "react";

const messages={disabled:"LIDDE ENS is not activated on this explorer.",available:"Available at the queried block; registration is not offered here.",reserved:"Reserved name.",grace:"Expired; renewal grace period. No active wallet resolution.",expired:"Expired; no active wallet resolution.",unavailable:"Name resolution unavailable.",registered:"Active lease.",verified:"Verified primary name.",unverified:"Reverse name did not match active forward ownership.","no-primary":"No verified primary name."};
export default function EnsIdentity({query,domain=false}){
 const [entry,setEntry]=useState(null),[clock,setClock]=useState(Date.now());
 useEffect(()=>{
  let alive=true,controller=null,running=false;
  setEntry(null);
  async function refresh(){
   if(running)return;running=true;controller=new AbortController();
   try{
    const r=await fetch("/api/ens?q="+encodeURIComponent(query),{cache:"no-store",signal:controller.signal});
    const value=await r.json();if(alive)setEntry({query,value,at:Date.now()});
   }catch{if(alive)setEntry({query,value:{status:"unavailable"},at:Date.now()});}
   finally{running=false;}
  }
  refresh();const interval=setInterval(refresh,10000),tick=setInterval(()=>setClock(Date.now()),1000);
  return()=>{alive=false;controller?.abort();clearInterval(interval);clearInterval(tick);};
 },[query]);
 const current=entry?.query===query?entry:null;
 const data=current?.value;
 const fresh=current&&clock-current.at<20000;
 const live=fresh&&data&&["registered","verified"].includes(data.status)&&(!data.expires||clock<data.expires*1000);
 if(!domain&&data?.status==="disabled")return null;
 return <section className="detail-card" aria-label="LIDDE ENS identity">
  <div className="panelhead"><div><span className="eyebrow">LIDDE ENS / READ ONLY</span><h2>{domain?query:"Primary name"}</h2></div></div>
  <dl>
   <div><dt>Status</dt><dd role="status">{!data?"Checking identity…":!fresh?"Refreshing identity…":!live&&["registered","verified"].includes(data.status)?"Lease expired; refreshing…":messages[data.status]||"Lookup unavailable."}</dd></div>
   {live&&data.name&&<div><dt>Verified name / lease</dt><dd><a className="link" href={"/?q="+encodeURIComponent(data.name)}>{data.name}</a></dd></div>}
   {domain&&live&&data.address&&<div><dt>Resolved wallet</dt><dd><span className="detail-address"><a className="mono" href={"/?q="+encodeURIComponent(data.address)}>{data.address}</a><button className="copy-button" aria-label="Copy resolved address" onClick={()=>navigator.clipboard?.writeText(data.address).catch(()=>{})}>Copy</button></span></dd></div>}
   {domain&&live&&!data.address&&<div><dt>Resolved wallet</dt><dd>Not set</dd></div>}
   {domain&&live&&data.owner&&<div><dt>Lease holder</dt><dd><a className="mono" href={"/?q="+encodeURIComponent(data.owner)}>{data.owner}</a></dd></div>}
   {fresh&&data?.expires&&<div><dt>Lease expiry (UTC)</dt><dd>{new Date(data.expires*1000).toISOString()}</dd></div>}
   {fresh&&data?.blockNumber&&<div><dt>Snapshot block</dt><dd>{BigInt(data.blockNumber).toString()}</dd></div>}
  </dl>
 </section>;
}
