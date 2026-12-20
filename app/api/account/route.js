import { unstable_cache } from "next/cache";
import { rpc } from "../../lib/network-server";
import { indexed } from "../../lib/indexer-server";
import { allowLookup } from "../../lib/rate-limit";
import {
  walletSample,
  decodeCursor,
  encodeCursor,
  normalizeTransaction,
} from "../../lib/account.mjs";
export const dynamic = "force-dynamic";
const sections = {
  transactions: "transactions",
  "token-transfers": "token-transfers",
  "internal-transactions": "internal-transactions",
  holdings: "token-balances",
  nfts: "nft",
};
export async function GET(req) {
  const u = new URL(req.url),
    address = u.searchParams.get("address"),
    section = u.searchParams.get("section") || "overview";
  if (!/^0x[\da-f]{40}$/i.test(address || ""))
    return Response.json({ error: "Invalid wallet address" }, { status: 400 });
  if (section !== "overview" && !sections[section])
    return Response.json(
      { error: "Unsupported account section" },
      { status: 400 },
    );
  let cursor;
  try {
    cursor = decodeCursor(u.searchParams.get("cursor"));
  } catch {
    return Response.json(
      { error: "Invalid pagination cursor" },
      { status: 400 },
    );
  }
  try {
    if (!(await allowLookup(req)))
      return Response.json(
        { error: "Too many account requests" },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    if ((await rpc("eth_chainId", [], 300)) !== "0x1205")
      throw Error("Wrong network");
    if (section === "overview")
      return Response.json(await sharedOverview(address.toLowerCase()), {
        headers: { "Cache-Control": "private, no-store" },
      });
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(cursor))
      params.set(key, String(val));
    const j = await indexed(
      "/addresses/" +
        address +
        "/" +
        sections[section] +
        (params.size ? "?" + params : ""),
    );
    const items = Array.isArray(j) ? j : j.items;
    if (!Array.isArray(items)) throw Error("Unexpected indexer response");
    return Response.json(
      {
        items:
          section === "transactions" ? items.map(normalizeTransaction) : items,
        next_cursor: encodeCursor(j.next_page_params),
        updated_at: new Date().toISOString(),
        source: "VeryScan",
        scope:
          section === "holdings" ? "Indexed token balances" : "Indexed page",
        limitation:
          section === "internal-transactions"
            ? "Upstream indexed traces only. Public RPC tracing is unavailable and completeness cannot be independently verified."
            : null,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      { error: "Account data temporarily unavailable. Retry shortly." },
      { status: 503 },
    );
  }
}

const accountOverview = unstable_cache(
  async (address) => {
    const head = await rpc("eth_getBlockByNumber", ["latest", false]);
    if (!head?.hash) throw Error("RPC head unavailable");
    const result = await Promise.allSettled([
      rpc("eth_getBalance", [address, head.number]),
      rpc("eth_getTransactionCount", [address, head.number]),
      rpc("eth_getCode", [address, head.number]),
      indexed("/addresses/" + address),
      indexed("/addresses/" + address + "/counters"),
      indexed("/addresses/" + address + "/transactions"),
      indexed("/addresses/" + address + "/token-balances"),
    ]);
    const value = (i) =>
      result[i].status === "fulfilled" ? result[i].value : null;
    const verify = await rpc("eth_getBlockByNumber", [head.number, false]);
    if (verify?.hash !== head.hash)
      throw Error("Chain reorganised; please retry");
    const tx = value(5),
      holdings = value(6);
    return {
      address,
      balance: value(0),
      nonce: value(1),
      is_contract: value(2) === null ? null : value(2) !== "0x",
      block_number: BigInt(head.number).toString(),
      block_hash: head.hash,
      indexed_address: value(3),
      counters: value(4),
      metrics:
        tx && Array.isArray(tx.items)
          ? walletSample(tx.items, address, tx.next_page_params !== null)
          : null,
      holdings_count: Array.isArray(holdings)
        ? new Set(
            holdings
              .filter((h) => {
                try {
                  return BigInt(h.value) > 0n;
                } catch {
                  return false;
                }
              })
              .map((h) => h.token?.address_hash)
              .filter(Boolean),
          ).size
        : null,
      indexer_available: !!tx,
      rpc_available: value(0) !== null,
      updated_at: new Date().toISOString(),
      source: "VeryChain RPC and VeryScan index",
      limitations:
        "Metrics cover indexed external transactions only. Self-transfers count as both incoming and outgoing. Internal value flows are excluded.",
    };
  },
  ["account-overview-v1"],
  { revalidate: 10 },
);

const overviewPending = new Map();
async function sharedOverview(address) {
  if (overviewPending.has(address)) return overviewPending.get(address);
  if (overviewPending.size >= 500) throw Error("Account server busy");
  const task = accountOverview(address).finally(() =>
    overviewPending.delete(address),
  );
  overviewPending.set(address, task);
  return task;
}
