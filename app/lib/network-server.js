import { unstable_cache } from "next/cache";
import { canonicalWindow, singleFlightCache } from "./live-network.mjs";
async function requestRpc(method, params = [], ttl = 0) {
  const r = await fetch(process.env.VERY_RPC_URL || "https://rpc.verylabs.io", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    ...(ttl ? { next: { revalidate: ttl } } : { cache: "no-store" }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Error("RPC unavailable");
  const j = await r.json();
  if (j.error || j.result === undefined) throw Error("RPC request failed");
  return j.result;
}
const recent = new Map();
function remember(b) {
  recent.set(b.hash, b);
  while (recent.size > 128) recent.delete(recent.keys().next().value);
}
const load = unstable_cache(
  async () => {
    if ((await rpc("eth_chainId", [], 300)) !== "0x1205")
      throw Error("Wrong network");
    const [latest, gas] = await Promise.all([
      rpc("eth_getBlockByNumber", ["latest", true]),
      rpc("eth_gasPrice"),
    ]);
    if (!latest?.hash) throw Error("Missing latest block");
    const raw = [latest];
    remember(latest);
    while (raw.length < 12 && BigInt(raw.at(-1).number) > 0n) {
      const hash = raw.at(-1).parentHash;
      let block = recent.get(hash);
      if (!block) {
        block = await rpc("eth_getBlockByHash", [hash, true], 3600);
        if (!block || block.hash !== hash)
          throw Error("Missing ancestor block");
        remember(block);
      }
      raw.push(block);
    }
    const blocks = canonicalWindow(raw),
      head = latest.number;
    return {
      head,
      gas,
      blocks,
      connected: true,
      updated_at: new Date().toISOString(),
      transport: "polling",
      window_size: blocks.length,
    };
  },
  ["network-window-v2"],
  { revalidate: 4 },
);
export const networkOverview = singleFlightCache(load);

const rpcPending = new Map();
export async function rpc(method, params = [], ttl = 0) {
  const key = JSON.stringify([method, params, ttl]);
  if (rpcPending.has(key)) return rpcPending.get(key);
  if (rpcPending.size >= 1000) throw Error("RPC busy");
  const task = requestRpc(method, params, ttl).finally(() =>
    rpcPending.delete(key),
  );
  rpcPending.set(key, task);
  return task;
}
