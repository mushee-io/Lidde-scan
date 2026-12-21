export function createRpcPool({ endpoints, fetcher = fetch, now = Date.now, timeout = 4000 }) {
  const states = [...new Set(endpoints)].map(url => ({ url, failures: 0, retryAt: 0, verifiedAt: 0 }));
  async function send(state, method, params, ttl) {
    const r = await fetcher(state.url, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      ...(ttl ? { next: { revalidate: ttl } } : { cache: "no-store" }),
      signal: AbortSignal.timeout(timeout),
    });
    if (!r.ok) throw Error("RPC unavailable");
    const j = await r.json();
    if (j.error || j.result === undefined) throw Error("RPC request failed");
    return j.result;
  }
  return async (method, params = [], ttl = 0) => {
    for (const state of states) {
      if (state.retryAt > now()) continue;
      try {
        if (!state.verifiedAt || now() - state.verifiedAt > 60000) {
          const chain = await send(state, "eth_chainId", [], 0);
          if (BigInt(chain) !== 4613n) throw Error("Wrong network");
          state.verifiedAt = now();
        }
        const result = await send(state, method, params, ttl);
        state.failures = 0; state.retryAt = 0;
        return result;
      } catch {
        state.verifiedAt = 0;
        state.retryAt = now() + Math.min(60000, 1000 * 2 ** Math.min(state.failures++, 6));
      }
    }
    throw Error("RPC unavailable; retrying after backoff");
  };
}
