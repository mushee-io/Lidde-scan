import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { readHolderPage } from "./native-holder-index.mjs";

export function compareKeys(a, b) {
  const x = BigInt(a.balance ?? a.coin_balance ?? a.fetched_coin_balance),
    y = BigInt(b.balance ?? b.coin_balance ?? b.fetched_coin_balance);
  if (x !== y) return x > y ? -1 : 1;
  const ah = (a.hash ?? a.address).toLowerCase(),
    bh = (b.hash ?? b.address).toLowerCase();
  return ah < bh ? -1 : ah > bh ? 1 : 0;
}
export function holderRanges() {
  const zero = "0x" + "0".repeat(40),
    bounds = [];
  for (const n of [
    "10000000000",
    "1000000000",
    "100000000",
    "10000000",
    "1000000",
    "100000",
    "50000",
    "25000",
    "20000",
    "15000",
    "10000",
    "8000",
    "6000",
    "5000",
    "4000",
    "3000",
    "2000",
    "1000",
    "500",
    "250",
    "200",
    "150",
    "100",
    "50",
    "10",
    "1",
  ])
    bounds.push({
      fetched_coin_balance: (BigInt(n) * 10n ** 18n).toString(),
      hash: zero,
      transactions_count: 0,
      items_count: 50,
    });
  for (let i = 1; i < 32; i++)
    bounds.push({
      fetched_coin_balance: (100n * 10n ** 18n).toString(),
      hash:
        "0x" + ((BigInt(i) * 2n ** 160n) / 32n).toString(16).padStart(40, "0"),
      transactions_count: 0,
      items_count: 50,
    });
  bounds.sort(compareKeys);
  return [null, ...bounds].map((start, i) => ({
    start,
    end: bounds[i] ?? null,
  }));
}
export async function scanRange({
  start,
  end,
  readPage,
  checkpoint = null,
  onProgress = () => {},
  maxPages = 10000,
}) {
  const addresses = new Set(checkpoint?.addresses || []);
  let cursor = checkpoint?.cursor ?? start,
    pages = checkpoint?.pages || 0;
  const cursors = new Set();
  while (pages < maxPages) {
    const key = JSON.stringify(cursor);
    if (cursors.has(key))
      throw Error("Repeated cursor; refusing partial range");
    cursors.add(key);
    const page = await readPage(cursor);
    if (
      !Array.isArray(page.items) ||
      (!page.items.length && page.next_page_params)
    )
      throw Error("Invalid holder page");
    let finished = false,
      previous = null;
    for (const a of page.items) {
      if (!/^0x[0-9a-f]{40}$/i.test(a.hash) || !/^\d+$/.test(a.coin_balance))
        throw Error("Invalid indexed holder");
      if (previous && compareKeys(previous, a) >= 0)
        throw Error("Unexpected holder ordering");
      previous = a;
      if (start && compareKeys(a, start) <= 0)
        throw Error("Indexer ignored range cursor");
      if (end && compareKeys(a, end) > 0) {
        finished = true;
        break;
      }
      if (BigInt(a.coin_balance) > 0n) addresses.add(a.hash.toLowerCase());
    }
    pages++;
    cursor = page.next_page_params ?? null;
    finished ||= !cursor;
    const state = {
      cursor,
      pages,
      addresses: [...addresses],
      complete: finished,
    };
    if (pages % 25 === 0 || finished) await onProgress(state);
    if (finished) return state;
  }
  throw Error("Range page limit reached");
}
export async function runRanges({ base, dir }) {
  await mkdir(dir, { recursive: true });
  async function read(path) {
    try {
      return JSON.parse(await readFile(path, "utf8"));
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
      return null;
    }
  }
  async function atomic(path, value) {
    await writeFile(path + ".tmp", JSON.stringify(value));
    await rename(path + ".tmp", path);
  }
  async function indexHead() {
    try {
      const r = await fetch(base.replace(/\/$/, "") + "/stats", {
        signal: AbortSignal.timeout(8000),
      });
      const j = await r.json();
      return r.ok && /^\d+$/.test(j.total_blocks)
        ? {
            number: String(j.total_blocks),
            observed_at: new Date().toISOString(),
          }
        : null;
    } catch {
      return null;
    }
  }
  let run = await read(dir + "/run.json");
  if (!run) {
    run = {
      started_at: new Date().toISOString(),
      base,
      ranges: holderRanges(),
      index_head_at_start: await indexHead(),
    };
    await atomic(dir + "/run.json", run);
  }
  if (
    run.base !== base ||
    Date.now() - Date.parse(run.started_at) > 12 * 3600000
  )
    throw Error(
      "Run configuration changed or checkpoint expired. Start with a clean output directory.",
    );
  let next = 0,
    nextRequest = 0,
    requests = 0;
  const results = [];
  async function readPage(cursor) {
    const now = Date.now(),
      slot = Math.max(now, nextRequest);
    nextRequest = slot + 250;
    await delay(slot - now);
    const j = await readHolderPage(base, cursor);
    requests++;
    if (requests % 100 === 0)
      console.log(
        JSON.stringify({
          requests,
          ranges_complete: results.filter(Boolean).length,
          range_count: run.ranges.length,
        }),
      );
    return j;
  }
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (next < run.ranges.length) {
        const i = next++,
          path = dir + "/range-" + i + ".json";
        const checkpoint = await read(path);
        results[i] = checkpoint?.complete
          ? checkpoint
          : await scanRange({
              ...run.ranges[i],
              checkpoint,
              readPage,
              onProgress: (state) => atomic(path, state),
            });
        console.log(
          "Range " +
            i +
            " complete: " +
            results[i].addresses.length +
            " holders",
        );
      }
    }),
  );
  if (results.length !== run.ranges.length || results.some((r) => !r.complete))
    throw Error("Incomplete scan");
  const seen = new Set();
  let rows = 0;
  for (const r of results)
    for (const a of r.addresses) {
      rows++;
      seen.add(a);
    }
  const snapshot = {
    schema_version: 1,
    chain_id: 4613,
    asset: "VERY",
    total_holders: seen.size,
    started_at: run.started_at,
    completed_at: new Date().toISOString(),
    index_head_at_start: run.index_head_at_start ?? null,
    index_head_at_completion: await indexHead(),
    pages_scanned: results.reduce((n, r) => n + r.pages, 0),
    ranges_scanned: results.length,
    duplicates_removed: rows - seen.size,
    complete: true,
    source: base + "/addresses",
    definition:
      "Unique addresses exposed by the native coin index with a positive VERY balance, including contracts.",
    consistency: "Rolling indexed-balance scan; not an atomic block snapshot.",
  };
  await atomic(dir + "/native-holders.json", snapshot);
  console.log("Complete snapshot: " + snapshot.total_holders + " holders");
  return snapshot;
}
