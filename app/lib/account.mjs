export const addressOf = (x) =>
  typeof x === "string" ? x : x?.hash || x?.address_hash || null;
export function integer(x) {
  try {
    return x == null ||
      x === "" ||
      (typeof x === "number" && !Number.isSafeInteger(x))
      ? null
      : BigInt(x);
  } catch {
    return null;
  }
}
export function formatUnits(value, decimals = 18) {
  const n = integer(value),
    d = Number(decimals);
  if (
    n === null ||
    decimals == null ||
    !Number.isInteger(d) ||
    d < 0 ||
    d > 255
  )
    return "Not available";
  const base = 10n ** BigInt(d),
    abs = n < 0n ? -n : n,
    f = (abs % base).toString().padStart(d, "0").replace(/0+$/, "");
  return (
    (n < 0n ? "-" : "") +
    (abs / base).toLocaleString("en-US") +
    (f ? "." + f : "")
  );
}
export function actualFee(gasUsed, effectiveGasPrice) {
  const gas = integer(gasUsed),
    price = integer(effectiveGasPrice);
  return gas === null || price === null ? null : (gas * price).toString();
}
export function direction(tx, account) {
  const a = account?.toLowerCase(),
    from = addressOf(tx.from)?.toLowerCase(),
    to = addressOf(tx.to)?.toLowerCase();
  if (!a) return null;
  return from === a && to === a
    ? "SELF"
    : from === a
      ? "OUT"
      : to === a
        ? "IN"
        : null;
}
export function normalizeTransaction(t) {
  return {
    ...t,
    from: addressOf(t.from),
    to: addressOf(t.to),
    block_number: t.block_number ?? null,
    value: integer(t.value)?.toString() ?? null,
    fee_value: t.receipt
      ? actualFee(t.receipt.gasUsed, t.receipt.effectiveGasPrice)
      : t.fee?.type === "actual"
        ? (integer(t.fee.value)?.toString() ?? null)
        : null,
    status:
      t.status === "ok" || t.status === "0x1"
        ? "success"
        : t.status === "error" || t.status === "0x0"
          ? "failed"
          : t.block_number == null
            ? "pending"
            : "unknown",
    transaction_type:
      t.transaction_types?.join(", ") ||
      (t.raw_input && t.raw_input !== "0x"
        ? "Contract interaction"
        : "Native transfer"),
  };
}
export function walletSample(items, account, hasMore) {
  const unique = [
    ...new Map(items.filter((t) => t.hash).map((t) => [t.hash, t])).values(),
  ];
  let incoming = 0,
    outgoing = 0,
    self = 0,
    received = 0n,
    sent = 0n,
    fees = 0n,
    feesKnown = true,
    valuesKnown = true;
  for (const raw of unique) {
    const t = normalizeTransaction(raw),
      d = direction(t, account);
    if (d === "IN" || d === "SELF") incoming++;
    if (d === "OUT" || d === "SELF") {
      outgoing++;
      if (t.fee_value === null) feesKnown = false;
      else fees += BigInt(t.fee_value);
    }
    if (d === "SELF") self++;
    if (t.status === "success") {
      const v = integer(t.value);
      if (v === null) valuesKnown = false;
      else {
        if (d === "IN" || d === "SELF") received += v;
        if (d === "OUT" || d === "SELF") sent += v;
      }
    }
  }
  const dates = unique
    .map((t) => t.timestamp)
    .filter((t) => t && Number.isFinite(Date.parse(t)))
    .sort((a, b) => Date.parse(a) - Date.parse(b));
  return {
    scope: hasMore ? "loaded_page" : "complete_indexed_external_history",
    count: unique.length,
    incoming,
    outgoing,
    self,
    received: valuesKnown ? received.toString() : null,
    sent: valuesKnown ? sent.toString() : null,
    fees: feesKnown ? fees.toString() : null,
    first: hasMore ? null : (dates[0] ?? null),
    latest: dates.at(-1) ?? null,
  };
}
export function filterTransactions(
  items,
  { filter = "all", query = "", account },
) {
  const q = query.toLowerCase().trim();
  return items.filter((t) => {
    const d = direction(t, account);
    if (filter === "in" && d !== "IN" && d !== "SELF") return false;
    if (filter === "out" && d !== "OUT" && d !== "SELF") return false;
    if (filter === "success" && t.status !== "success") return false;
    if (filter === "failed" && t.status !== "failed") return false;
    if (filter === "contracts" && (!t.raw_input || t.raw_input === "0x"))
      return false;
    return (
      !q ||
      [t.hash, t.from, t.to, t.block_number, t.method, t.transaction_type].some(
        (x) =>
          String(x ?? "")
            .toLowerCase()
            .includes(q),
      )
    );
  });
}
export function encodeCursor(value) {
  return value
    ? Buffer.from(JSON.stringify(value)).toString("base64url")
    : null;
}
export function decodeCursor(value) {
  if (!value) return {};
  if (value.length > 3000 || !/^[\w-]+$/.test(value))
    throw Error("Invalid pagination cursor");
  const j = JSON.parse(Buffer.from(value, "base64url").toString());
  if (
    !j ||
    Array.isArray(j) ||
    typeof j !== "object" ||
    Object.keys(j).length > 15
  )
    throw Error("Invalid pagination cursor");
  const allowed = new Set([
    "block_number",
    "block_index",
    "transaction_index",
    "log_index",
    "index",
    "items_count",
    "hash",
    "token_contract_address_hash",
    "token_id",
    "batch_block_hash",
    "batch_transaction_hash",
    "batch_log_index",
    "index_in_batch",
    "id",
    "value",
    "holder_address_hash",
    "token_type",
    "inserted_at",
    "nonce",
  ]);
  for (const [k, v] of Object.entries(j))
    if (
      !allowed.has(k) ||
      !(v === null || typeof v === "string" || typeof v === "number") ||
      String(v).length > 150
    )
      throw Error("Invalid pagination cursor");
  return j;
}
