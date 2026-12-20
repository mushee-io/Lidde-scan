import { unstable_cache } from "next/cache";
const base = (
  process.env.VERY_INDEXER_URL || "https://www.veryscan.io/api/v2"
).replace(/\/$/, "");
const pending = new Map();
const cached = unstable_cache(
  async (path) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await fetch(base + path, {
        cache: "no-store",
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(7000),
      });
      if (r.ok) return r.json();
      if (r.status !== 429 && r.status < 500)
        throw Error("Indexed data unavailable");
      if (attempt === 1) throw Error("Indexed data temporarily unavailable");
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  },
  ["account-index-v1"],
  { revalidate: 10 },
);
export async function indexed(path) {
  if (pending.has(path)) return pending.get(path);
  if (pending.size > 1000) throw Error("Indexer busy");
  const task = cached(path).finally(() => pending.delete(path));
  pending.set(path, task);
  return task;
}
