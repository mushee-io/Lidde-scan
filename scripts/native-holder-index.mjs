import { setTimeout as delay } from "node:timers/promises";

export async function scanHolders({
  readPage,
  onProgress = () => {},
  checkpoint = null,
  maxPages = 10000,
  wait = () => delay(250),
}) {
  const seen = new Set(checkpoint?.addresses || []);
  let cursor = checkpoint?.cursor || null,
    pages = checkpoint?.pages || 0,
    duplicates = checkpoint?.duplicates || 0;
  const startedAt = checkpoint?.started_at || new Date().toISOString();
  if (checkpoint && Date.now() - Date.parse(startedAt) > 4 * 3600000)
    throw Error("Checkpoint is over four hours old; restart the scan.");
  const cursors = new Set();
  while (pages < maxPages) {
    const key = JSON.stringify(cursor);
    if (cursors.has(key))
      throw Error("Repeated cursor; refusing a partial total");
    cursors.add(key);
    const page = await readPage(cursor);
    if (!Array.isArray(page.items)) throw Error("Invalid holder page");
    if (page.items.length === 0 && page.next_page_params)
      throw Error("Empty intermediate holder page");
    for (const account of page.items) {
      if (
        !/^0x[0-9a-f]{40}$/i.test(account.hash) ||
        !/^\d+$/.test(account.coin_balance)
      )
        throw Error("Invalid address or balance; refusing a partial total");
      if (BigInt(account.coin_balance) > 0n) {
        const address = account.hash.toLowerCase();
        if (seen.has(address)) duplicates++;
        else seen.add(address);
      }
    }
    pages++;
    cursor = page.next_page_params ?? null;
    if (pages % 25 === 0 || !cursor)
      await onProgress({
        started_at: startedAt,
        pages,
        cursor,
        duplicates,
        addresses: [...seen],
      });
    if (!cursor)
      return {
        schema_version: 1,
        chain_id: 4613,
        asset: "VERY",
        total_holders: seen.size,
        started_at: startedAt,
        completed_at: new Date().toISOString(),
        pages_scanned: pages,
        duplicates_removed: duplicates,
        complete: true,
        definition:
          "Unique indexed addresses with a positive native VERY balance, including contracts.",
        consistency: "Rolling index scan, not an atomic block snapshot.",
      };
    await wait();
  }
  throw Error("Scan page limit reached; refusing a partial total");
}
export async function readHolderPage(
  base,
  cursor,
  { fetcher = fetch, sleep = delay } = {},
) {
  const url = new URL(base.replace(/\/$/, "") + "/addresses");
  if (cursor)
    for (const [key, value] of Object.entries(cursor))
      url.searchParams.set(key, String(value));
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const r = await fetcher(url, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(20000),
      });
      if (r.status === 429 || r.status >= 500) {
        const seconds = Number(r.headers.get("retry-after"));
        await sleep(
          Number.isFinite(seconds) && seconds > 0
            ? Math.min(seconds * 1000, 60000)
            : Math.min(1000 * 2 ** attempt, 30000),
        );
        continue;
      }
      if (!r.ok) throw Error("Indexer HTTP " + r.status);
      return await r.json();
    } catch (e) {
      if (attempt === 5) throw e;
      await sleep(Math.min(1000 * 2 ** attempt, 30000));
    }
  }
  throw Error("Indexer unavailable after retries");
}
