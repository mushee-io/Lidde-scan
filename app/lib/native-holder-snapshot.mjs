export function validateSnapshot(value, now = Date.now()) {
  if (
    value?.schema_version !== 1 ||
    value?.chain_id !== 4613 ||
    value?.asset !== "VERY" ||
    value?.complete !== true ||
    !Number.isSafeInteger(value.total_holders) ||
    value.total_holders < 1 ||
    !Number.isSafeInteger(value.pages_scanned) ||
    value.pages_scanned < 1
  )
    throw Error("Invalid holder snapshot");
  const start = Date.parse(value.started_at),
    end = Date.parse(value.completed_at);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end < start ||
    end > now + 300000 ||
    end - start > 12 * 3600000
  )
    throw Error("Invalid snapshot timestamps");
  return { ...value, stale: now - end > 36 * 3600000 };
}
