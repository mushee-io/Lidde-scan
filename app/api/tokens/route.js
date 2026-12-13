export const dynamic = "force-dynamic";
const base = (
  process.env.VERY_INDEXER_URL || "https://www.veryscan.io/api/v2"
).replace(/\/$/, "");
const rpcUrl = process.env.VERY_RPC_URL || "https://rpc.verylabs.io";
async function get(path) {
  const r = await fetch(base + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(7000),
    headers: { accept: "application/json" },
  });
  if (!r.ok) throw Error("Indexer unavailable");
  return r.json();
}
async function rpc(method, params = []) {
  const r = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(7000),
    cache: "no-store",
  });
  if (!r.ok) throw Error("RPC unavailable");
  const j = await r.json();
  if (j.error) throw Error(j.error.message);
  return j.result;
}
const val = (r) => (r.status === "fulfilled" ? r.value : null);
function decode(s) {
  try {
    if (!s || s === "0x") return null;
    const b = Buffer.from(s.slice(2), "hex");
    if (b.length === 32) return b.toString("utf8").replace(/\0+$/, "");
    if (b.length < 64) return null;
    const off = Number(BigInt("0x" + b.subarray(0, 32).toString("hex")));
    if (!Number.isSafeInteger(off) || off + 32 > b.length) return null;
    const len = Number(
      BigInt("0x" + b.subarray(off, off + 32).toString("hex")),
    );
    if (len < 0 || off + 32 + len > b.length) return null;
    return b.subarray(off + 32, off + 32 + len).toString("utf8");
  } catch {
    return null;
  }
}
async function erc20(address) {
  if ((await rpc("eth_chainId")) !== "0x1205") throw Error("Wrong network");
  const code = await rpc("eth_getCode", [address, "latest"]);
  if (!code || code === "0x") throw Error("Not a contract");
  const results = await Promise.allSettled(
    ["0x06fdde03", "0x95d89b41", "0x313ce567", "0x18160ddd"].map((data) =>
      rpc("eth_call", [{ to: address, data }, "latest"]),
    ),
  );
  const [name, symbol, decimals, total_supply] = results.map(val);
  if (!decimals || decimals === "0x" || !total_supply || total_supply === "0x")
    throw Error("ERC-20 metadata unavailable");
  return {
    address_hash: address,
    name: decode(name),
    symbol: decode(symbol),
    decimals: BigInt(decimals).toString(),
    total_supply: BigInt(total_supply).toString(),
    type: "ERC-20",
  };
}
export async function GET(req) {
  const u = new URL(req.url),
    address = u.searchParams.get("address"),
    q = (u.searchParams.get("q") || "").trim().slice(0, 100);
  try {
    if (address) {
      if (!/^0x[0-9a-f]{40}$/i.test(address))
        return Response.json(
          { error: "Invalid contract address" },
          { status: 400 },
        );
      const [token, holders, transfers, info, contract] =
        await Promise.allSettled([
          get("/tokens/" + address),
          get("/tokens/" + address + "/holders"),
          get("/tokens/" + address + "/transfers"),
          get("/addresses/" + address),
          get("/smart-contracts/" + address),
        ]);
      let item = val(token),
        source = "VeryScan";
      if (!item) {
        item = await erc20(address);
        source = "VeryChain RPC";
      }
      return Response.json({
        token: item,
        addressInfo: val(info),
        contractInfo: val(contract)
          ? {
              name: val(contract).name,
              is_verified: val(contract).is_verified,
              compiler_version: val(contract).compiler_version,
            }
          : null,
        holders: val(holders)?.items ?? null,
        transfers: val(transfers)?.items ?? null,
        source,
      });
    }
    const params = new URLSearchParams({ type: "ERC-20" });
    if (q) params.set("q", q);
    const data = await get("/tokens?" + params);
    if (!Array.isArray(data.items)) throw Error("Unexpected indexer response");
    return Response.json({ items: data.items, source: "VeryScan" });
  } catch (e) {
    return Response.json(
      { error: e.message || "Token data unavailable" },
      { status: 503 },
    );
  }
}
