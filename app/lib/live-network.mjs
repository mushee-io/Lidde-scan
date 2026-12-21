export function singleFlightCache(load, { ttl = 4000, now = Date.now } = {}) {
  let value,
    at = 0,
    pending;
  return async () => {
    if (value && now() - at < ttl) return value;
    if (pending) return pending;
    pending = Promise.resolve()
      .then(load)
      .then((v) => {
        value = v;
        at = now();
        return v;
      })
      .catch((error) => {
        if (value) return { ...value, stale: true, connected: false };
        throw error;
      })
      .finally(() => {
        pending = null;
      });
    return pending;
  };
}
export function canonicalWindow(blocks) {
  const sorted = [...blocks].sort((a, b) =>
    BigInt(a.number) > BigInt(b.number) ? -1 : 1,
  );
  for (let i = 1; i < sorted.length; i++)
    if (
      BigInt(sorted[i - 1].number) !== BigInt(sorted[i].number) + 1n ||
      sorted[i - 1].parentHash !== sorted[i].hash
    )
      throw Error("Inconsistent canonical block window");
  const seen = new Set();
  return sorted.map((b) => ({
    ...b,
    transactions: (b.transactions || []).filter((t) => {
      if (!t?.hash || seen.has(t.hash)) return false;
      seen.add(t.hash);
      return true;
    }),
  }));
}
