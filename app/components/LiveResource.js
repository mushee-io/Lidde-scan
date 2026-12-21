"use client";
import { useEffect, useRef, useState, useCallback } from "react";
const flights = new Map();
async function read(url) {
  const found = flights.get(url);
  if (found && Date.now() - found.at < 1500) return found.promise;
  const promise = fetch(url, { signal: AbortSignal.timeout(15000) }).then(
    async (r) => {
      const j = await r.json();
      if (!r.ok) throw Error(j.error || "Data unavailable");
      return j;
    },
  );
  for (const [key, value] of flights)
    if (Date.now() - value.at > 60000) flights.delete(key);
  while (flights.size >= 128) flights.delete(flights.keys().next().value);
  flights.set(url, { at: Date.now(), promise });
  try {
    return await promise;
  } catch (e) {
    flights.delete(url);
    throw e;
  }
}
export function useLiveResource(url, interval = 5000, initialData = null) {
  const [data, setData] = useState(initialData),
    [error, setError] = useState(""),
    [refreshing, setRefreshing] = useState(false);
  const alive = useRef(false),
    pending = useRef(false),
    failures = useRef(0);
  const refresh = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    setRefreshing(true);
    try {
      const j = await read(url);
      if (alive.current) {
        setData(j);
        setError("");
        failures.current = 0;
      }
    } catch (e) {
      if (alive.current) {
        setError(e.message);
        failures.current++;
      }
    } finally {
      pending.current = false;
      if (alive.current) setRefreshing(false);
    }
  }, [url]);
  useEffect(() => {
    alive.current = true;
    let timer;
    async function loop() {
      if (document.visibilityState !== "hidden") await refresh();
      if (alive.current)
        timer = setTimeout(
          loop,
          Math.min(60000, interval * 2 ** Math.min(failures.current, 4)) +
            Math.random() * 500,
        );
    }
    loop();
    const resume = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => {
      alive.current = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
  }, [refresh, interval]);
  return { data, error, refresh, refreshing };
}
export function RefreshStatus({ data, error, refresh, refreshing }) {
  const stamp = data?.updated_at || data?.completed_at;
  const stale =
    !!error ||
    data?.stale ||
    (stamp && Date.now() - Date.parse(stamp) > 45000 && !data?.completed_at);
  return (
    <div className="section-heading caption" role="status">
      <span>
        {stale ? "Stale data · " : data ? "Live · " : "Connecting · "}
        {stamp
          ? "Updated " +
            new Date(stamp).toLocaleTimeString("en-GB", { timeZone: "UTC" }) +
            " UTC"
          : "Waiting for data"}
        {error ? " · Connection interrupted" : ""}
      </span>
      <button className="link" disabled={refreshing} onClick={refresh}>
        {refreshing ? "Refreshing…" : "Refresh"}
      </button>
    </div>
  );
}
