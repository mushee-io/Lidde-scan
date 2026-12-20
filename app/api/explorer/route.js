export const dynamic = "force-dynamic";
import { rpc, networkOverview } from "../../lib/network-server";
import { allowLookup } from "../../lib/rate-limit";
export async function GET(req) {
  try {
    const q = (new URL(req.url).searchParams.get("q") || "").trim();
    if (!q)
      return Response.json(await networkOverview(), {
        headers: {
          "Cache-Control":
            "public, max-age=0, s-maxage=4, stale-while-revalidate=8",
        },
      });
    if (!(await allowLookup(req)))
      return Response.json(
        { error: "Too many lookups" },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    if ((await rpc("eth_chainId", [], 300)) !== "0x1205")
      throw Error("Wrong network");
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
  } catch (e) {
    return Response.json(
      { error: e.message || "Network unavailable" },
      { status: 503 },
    );
  }
}
