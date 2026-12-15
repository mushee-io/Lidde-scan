import {isNameQuery,parseQuery} from "../../lib/lidde-ens.mjs";
export const dynamic = "force-dynamic";
const url = process.env.VERY_RPC_URL || "https://rpc.verylabs.io";
async function rpc(method, params = []) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Error("RPC unavailable");
  const j = await r.json();
  if (j.error) throw Error(j.error.message);
  return j.result;
}
export async function GET(req) {
  try {
    const q = (new URL(req.url).searchParams.get("q") || "").trim();
    if (isNameQuery(q)) {
      try { parseQuery(q); } catch (e) { return Response.json({error:e.message},{status:400}); }
      return Response.json({kind:"Domain",name:q},{headers:{"Cache-Control":"no-store"}});
    }
    if ((await rpc("eth_chainId")) !== "0x1205") throw Error("Wrong network");
    if (q) {
      if (/^0x[a-f0-9]{40}$/i.test(q)) {
        const [balance, nonce, code] = await Promise.all([
          rpc("eth_getBalance", [q, "latest"]),
          rpc("eth_getTransactionCount", [q, "latest"]),
          rpc("eth_getCode", [q, "latest"]),
        ]);
        return Response.json({
          kind: "Address",
          address: q,
          balance,
          nonce,
          contract: code !== "0x",
        });
      }
      if (/^0x[a-f0-9]{64}$/i.test(q)) {
        const tx = await rpc("eth_getTransactionByHash", [q]);
        if (tx) {
          const receipt = await rpc("eth_getTransactionReceipt", [q]);
          return Response.json({
            kind: "Transaction",
            ...tx,
            status: receipt?.status ?? null,
          });
        }
        const block = await rpc("eth_getBlockByHash", [q, false]);
        if (block) return Response.json({ kind: "Block", ...block });
      }
      if (/^\d{1,18}$/.test(q)) {
        const block = await rpc("eth_getBlockByNumber", [
          "0x" + BigInt(q).toString(16),
          false,
        ]);
        if (block) return Response.json({ kind: "Block", ...block });
      }
      return Response.json(
        { error: "No matching block, address or transaction found." },
        { status: 404 },
      );
    }
    const [head, gas] = await Promise.all([
      rpc("eth_blockNumber"),
      rpc("eth_gasPrice"),
    ]);
    const n = BigInt(head);
    const blocks = (
      await Promise.allSettled(
        Array.from({ length: Number(n < 5n ? n + 1n : 6n) }, (_, i) =>
          rpc("eth_getBlockByNumber", [
            "0x" + (n - BigInt(i)).toString(16),
            true,
          ]),
        ),
      )
    )
      .filter((x) => x.status === "fulfilled" && x.value)
      .map((x) => x.value);
    return Response.json({ head, gas, blocks, connected: true });
  } catch (e) {
    return Response.json(
      { error: e.message || "Network unavailable" },
      { status: 503 },
    );
  }
}
