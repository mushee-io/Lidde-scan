import { createHash } from "node:crypto";
const local = new Map();
export async function allowLookup(req) {
  const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown",
    key =
      "lookup:" +
      createHash("sha256").update(ip).digest("hex").slice(0, 24) +
      ":" +
      Math.floor(Date.now() / 60000);
  const url = process.env.UPSTASH_REDIS_REST_URL,
    token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    const r = await fetch(url, {
      method: "POST",
      headers: {
        authorization: "Bearer " + token,
        "content-type": "application/json",
      },
      body: JSON.stringify([
        "EVAL",
        "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],120) end; return n",
        "1",
        key,
      ]),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    const j = await r.json();
    if (!r.ok || j.error || !Number.isFinite(j.result))
      throw Error("Rate limiter unavailable");
    return j.result <= 60;
  }
  for (const [k, v] of local) if (v.until < Date.now()) local.delete(k);
  if (local.size > 10000) return false;
  const entry = local.get(key) || { count: 0, until: Date.now() + 120000 };
  local.set(key, entry);
  return ++entry.count <= 60;
}
