import test from 'node:test';
import assert from 'node:assert/strict';
import { createRpcPool } from '../app/lib/rpc-pool.mjs';
import { singleFlightCache } from '../app/lib/live-network.mjs';
test('failed primary fails over, rejects wrong chain, and recovers after backoff', async () => {
 let time=100, down=true; const calls=[];
 const rpc=createRpcPool({endpoints:['primary','wrong','backup'],now:()=>time,fetcher:async(url,init)=>{
 calls.push(url); if(url==='primary' && down) throw Error('offline');
 const method=JSON.parse(init.body).method;
 return {ok:true,json:async()=>({result:method==='eth_chainId'?(url==='wrong'?'0x1':'0x1205'):url})};
 }});
 assert.equal(await rpc('eth_blockNumber'),'backup');
 down=false; time+=2000; assert.equal(await rpc('eth_blockNumber'),'primary');
});
test('cached fallback retains original timestamp and explicitly marks stale; recovery clears stale',async()=>{
 let time=100,down=false;
 const get=singleFlightCache(async()=>{if(down)throw Error('offline');return {updated_at:'original',connected:true}}, {ttl:1,now:()=>time});
 await get();time+=2;down=true;const stale=await get();assert.equal(stale.updated_at,'original');assert.equal(stale.stale,true);assert.equal(stale.connected,false);
 down=false;time+=2;assert.equal((await get()).stale,undefined);
});
