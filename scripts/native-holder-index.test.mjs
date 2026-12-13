import test from "node:test";
import assert from "node:assert/strict";
import { scanHolders, readHolderPage } from "./native-holder-index.mjs";
import {
  holderRanges,
  scanRange,
  compareKeys,
} from "./native-holder-ranges.mjs";
import { validateSnapshot } from "../app/lib/native-holder-snapshot.mjs";
const a = (n, b = "100000000000000000000") => ({
  hash: "0x" + BigInt(n).toString(16).padStart(40, "0"),
  coin_balance: b,
  transactions_count: null,
});
const cursor = (x) => ({
  hash: x.hash,
  fetched_coin_balance: x.coin_balance,
  transactions_count: null,
  items_count: 50,
});
test("all ranges cover positive balances exactly once, including split boundaries and same-balance accounts", async () => {
  const ranges = holderRanges(),
    rows = [
      a(0, "100000000000000000000"),
      a(1, "1900000000000000000000000000"),
      a(3, "0"),
      a(4, "1"),
      ...ranges.flatMap((r, i) =>
        r.end
          ? [
              a(BigInt(r.end.hash), r.end.fetched_coin_balance),
              a(BigInt(r.end.hash) + 1n, r.end.fetched_coin_balance),
            ]
          : [],
      ),
      ...Array.from({ length: 100 }, (_, i) =>
        a((BigInt(i) * 2n ** 160n) / 100n),
      ),
    ];
  const unique = [...new Map(rows.map((x) => [x.hash, x])).values()]
    .filter((x) => BigInt(x.coin_balance) > 0n)
    .sort(compareKeys);
  const expected = new Set(unique.map((x) => x.hash));
  const found = [];
  for (const range of ranges) {
    const result = await scanRange({
      ...range,
      readPage: async (key) => {
        const tail = unique.filter((x) => !key || compareKeys(x, key) > 0),
          page = tail.slice(0, 7);
        return {
          items: page,
          next_page_params: tail.length > 7 ? cursor(page.at(-1)) : null,
        };
      },
    });
    found.push(...result.addresses);
  }
  assert.deepEqual(new Set(found), expected);
  assert.equal(found.length, new Set(found).size);
});
test("numeric balances use bigint precision", () =>
  assert(compareKeys(a(1, "9007199254740993"), a(2, "9007199254740992")) < 0));
test("upstream error never returns a partial count", async () => {
  let calls = 0;
  await assert.rejects(
    scanHolders({
      readPage: async () => {
        if (calls++) throw Error("offline");
        return { items: [a(1)], next_page_params: { page: 2 } };
      },
      wait: async () => {},
    }),
    /offline/,
  );
});
test("malformed balances are rejected", async () => {
  await assert.rejects(
    scanRange({
      start: null,
      end: null,
      readPage: async () => ({
        items: [a(1, "unknown")],
        next_page_params: null,
      }),
    }),
    /Invalid indexed/,
  );
});
test("repeated cursors fail instead of looping or publishing", async () => {
  await assert.rejects(
    scanRange({
      start: null,
      end: null,
      readPage: async () => ({ items: [a(1)], next_page_params: { page: 2 } }),
    }),
    /Repeated cursor/,
  );
});
test("range rejects an ignored initial cursor", async () => {
  await assert.rejects(
    scanRange({
      start: cursor(a(5)),
      end: null,
      readPage: async () => ({ items: [a(1)], next_page_params: null }),
    }),
    /ignored range/,
  );
});
test("range page cap rejects incomplete totals", async () => {
  await assert.rejects(
    scanRange({
      start: null,
      end: null,
      maxPages: 1,
      readPage: async () => ({ items: [a(1)], next_page_params: { page: 2 } }),
    }),
    /page limit/,
  );
});
test("zero balances excluded and duplicate addresses removed", async () => {
  const j = await scanHolders({
    readPage: async () => ({
      items: [a(1), a(1), a(2, "0")],
      next_page_params: null,
    }),
  });
  assert.equal(j.total_holders, 1);
  assert.equal(j.duplicates_removed, 1);
  assert.equal(j.complete, true);
});
test("checkpoint resumes without losing counted accounts", async () => {
  const j = await scanRange({
    start: null,
    end: null,
    checkpoint: { addresses: [a(1).hash], pages: 25, cursor: cursor(a(1)) },
    readPage: async () => ({ items: [a(2)], next_page_params: null }),
  });
  assert.equal(j.addresses.length, 2);
  assert.equal(j.pages, 26);
});
test("429 retries honour server backoff", async () => {
  let calls = 0;
  const sleeps = [];
  const j = await readHolderPage("https://example.test/api/v2", null, {
    fetcher: async () =>
      calls++
        ? Response.json({ items: [] })
        : new Response("", { status: 429, headers: { "retry-after": "2" } }),
    sleep: async (ms) => sleeps.push(ms),
  });
  assert.equal(calls, 2);
  assert.deepEqual(sleeps, [2000]);
  assert.deepEqual(j.items, []);
});
const now = Date.now(),
  valid = {
    schema_version: 1,
    chain_id: 4613,
    asset: "VERY",
    total_holders: 123,
    started_at: new Date(now - 60000).toISOString(),
    completed_at: new Date(now).toISOString(),
    pages_scanned: 3,
    complete: true,
  };
test("snapshot validates completeness and rejects fake zero", () => {
  assert.equal(validateSnapshot(valid, now).stale, false);
  assert.throws(() => validateSnapshot({ ...valid, total_holders: 0 }));
  assert.throws(() => validateSnapshot({ ...valid, complete: false }));
  assert.throws(() => validateSnapshot({ ...valid, chain_id: 1 }));
});
test("old snapshots are labelled stale and impossible timestamps rejected", () => {
  assert.equal(validateSnapshot(valid, now + 37 * 3600000).stale, true);
  assert.throws(() =>
    validateSnapshot(
      { ...valid, completed_at: new Date(now + 3600000).toISOString() },
      now,
    ),
  );
});
