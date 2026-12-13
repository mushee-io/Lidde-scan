export const dynamic = "force-dynamic";
const base = (
  process.env.VERY_INDEXER_URL || "https://www.veryscan.io/api/v2"
).replace(/\/$/, "");
export async function GET(req) {
  const input = new URL(req.url).searchParams,
    params = new URLSearchParams();
  const fields = {
    hash: /^0x[0-9a-f]{40}$/i,
    transactions_count: /^(\d{1,30}|null)$/,
    fetched_coin_balance: /^\d{1,100}$/,
    items_count: /^\d{1,10}$/,
  };
  for (const [key, pattern] of Object.entries(fields)) {
    const value = input.get(key);
    if (value !== null) {
      if (!pattern.test(value))
        return Response.json(
          { error: "Invalid holder pagination" },
          { status: 400 },
        );
      params.set(key, value);
    }
  }
  if (params.size && params.size !== 4)
    return Response.json(
      { error: "Incomplete holder pagination" },
      { status: 400 },
    );
  try {
    const r = await fetch(
      base + "/addresses" + (params.size ? "?" + params : ""),
      {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
        headers: { accept: "application/json" },
      },
    );
    if (!r.ok) throw Error("Native holder index unavailable");
    const j = await r.json();
    if (!Array.isArray(j.items)) throw Error("Unexpected holder response");
    return Response.json({
      items: j.items,
      next_page_params: j.next_page_params ?? null,
      source: "VeryScan",
      total_holders: null,
      total_supply:
        typeof j.total_supply === "string" &&
        /^[0-9]+$/.test(j.total_supply) &&
        BigInt(j.total_supply) > 0n
          ? j.total_supply
          : null,
    });
  } catch {
    return Response.json(
      { error: "Native VERY holder data is temporarily unavailable." },
      { status: 503 },
    );
  }
}
