import test from "node:test";
import assert from "node:assert/strict";
import {
  singleFlightCache,
  canonicalWindow,
} from "../app/lib/live-network.mjs";
import { supply } from "../app/data/supply.mjs";
const b = (n, hash, parent, tx = []) => ({
  number: "0x" + n.toString(16),
  hash,
  parentHash: parent,
  transactions: tx.map((hash) => ({ hash })),
});
test("100 simultaneous readers share a request; expiry refreshes", async () => {
  let calls = 0,
    time = 100;
  const get = singleFlightCache(async () => ({ id: ++calls }), {
    ttl: 10,
    now: () => time,
  });
  const values = await Promise.all(Array.from({ length: 100 }, get));
  assert.equal(calls, 1);
  assert(values.every((x) => x.id === 1));
  time += 11;
  await get();
  assert.equal(calls, 2);
});
test("failed refresh releases lock and permits recovery", async () => {
  let calls = 0;
  const get = singleFlightCache(async () => {
    if (++calls === 1) throw Error("offline");
    return { ok: true };
  });
  await assert.rejects(get());
  assert((await get()).ok);
});
test("canonical windows reject gaps and mixed forks", () => {
  assert.throws(() => canonicalWindow([b(4, "a", "b"), b(2, "b", "c")]));
  assert.throws(() => canonicalWindow([b(4, "a", "wrong"), b(3, "b", "c")]));
});
test("canonical replacement excludes orphan transactions and deduplicates", () => {
  const old = canonicalWindow([
    b(2, "old", "one", ["orphan"]),
    b(1, "one", "zero"),
  ]);
  const fresh = canonicalWindow([
    b(2, "new", "one", ["new", "new"]),
    b(1, "one", "zero"),
  ]);
  assert.equal(old[0].transactions.length, 1);
  assert.deepEqual(
    fresh.flatMap((x) => x.transactions.map((t) => t.hash)),
    ["new"],
  );
});
test("reported supply does not imply verified circulation", () => {
  assert.equal(supply.maximum_supply, "10000000000");
  assert.equal(supply.onchain_total_supply, null);
  assert.equal(supply.circulating_supply, null);
  assert.equal(supply.circulation_percentage, null);
  assert.equal(supply.non_circulating_supply, null);
  assert.deepEqual(supply.verified_excluded_addresses, []);
});
