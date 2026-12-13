export const dynamic = "force-dynamic";
const base = (
  process.env.VERY_INDEXER_URL || "https://www.veryscan.io/api/v2"
).replace(/\/$/, "");
async function get(path) {
  const r = await fetch(base + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: { accept: "application/json" },
  });
  if (!r.ok) throw Error("Indexed data unavailable");
  return r.json();
}
export async function GET(req) {
  const u = new URL(req.url),
    mode = u.searchParams.get("mode") || "markets",
    q = (u.searchParams.get("q") || "").trim().slice(0, 100);
  try {
    if (mode === "contract") {
      if (!/^0x[0-9a-f]{40}$/i.test(q))
        return Response.json(
          { error: "Enter a valid contract address" },
          { status: 400 },
        );
      const [a, c] = await Promise.allSettled([
        get("/addresses/" + q),
        get("/smart-contracts/" + q),
      ]);
      const address = a.status === "fulfilled" ? a.value : null,
        contract = c.status === "fulfilled" ? c.value : null;
      if (!address && !contract)
        throw Error("Contract information unavailable");
      return Response.json({ address, contract, source: "VeryScan" });
    }
    if (mode === "nfts") {
      const p = new URLSearchParams({ type: "ERC-721,ERC-1155" });
      if (q) p.set("q", q);
      const j = await get("/tokens?" + p);
      if (!Array.isArray(j.items)) throw Error("Unexpected indexer response");
      return Response.json({
        items: j.items.filter((t) => ["ERC-721", "ERC-1155"].includes(t.type)),
        source: "VeryScan",
      });
    }
    if (mode === "markets") {
      const p = new URLSearchParams({ type: "ERC-20" });
      if (q) p.set("q", q);
      const [tokens, stats] = await Promise.allSettled([
        get("/tokens?" + p),
        get("/stats"),
      ]);
      if (tokens.status !== "fulfilled" || !Array.isArray(tokens.value.items))
        throw Error("Market directory unavailable");
      return Response.json({
        items: tokens.value.items,
        stats: stats.status === "fulfilled" ? stats.value : null,
        source: "VeryScan",
      });
    }
    return Response.json({ error: "Unknown mode" }, { status: 400 });
  } catch (e) {
    return Response.json(
      { error: e.message || "Data unavailable" },
      { status: 503 },
    );
  }
}
