"use client";
import { useEffect, useState } from "react";
export function useHolderSummary() {
  const [summary, setSummary] = useState(null),
    [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    async function refresh() {
      try {
        const r = await fetch("/api/native/summary", {
          signal: controller.signal,
        });
        if (!r.ok) throw Error("Snapshot unavailable");
        const j = await r.json();
        if (active) {
          setSummary(j);
          setUnavailable(false);
        }
      } catch (e) {
        if (active && e.name !== "AbortError") setUnavailable(true);
      }
    }
    refresh();
    const timer = setInterval(refresh, 300000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
  }, []);
  return { summary, unavailable };
}
export default function NativeHolderTotal() {
  const { summary, unavailable } = useHolderSummary();
  return (
    <article className="native-holder-total">
      <small>Total VERY holders</small>
      <strong aria-live="polite">
        {summary
          ? summary.total_holders.toLocaleString("en-US")
          : unavailable
            ? "Preparing index"
            : "Counting…"}
      </strong>
      <span className="metric-note">
        Positive-balance addresses · Indexed snapshot
      </span>
      {summary && (
        <p className="snapshot-time">
          {summary.stale ? "Last complete scan" : "Updated"}{" "}
          {new Date(summary.completed_at).toLocaleString("en-GB", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "UTC",
          })}{" "}
          UTC{summary.stale ? " · Refresh overdue" : ""}
          {unavailable || summary.source_status === "fallback"
            ? " · Last saved snapshot"
            : ""}
        </p>
      )}
    </article>
  );
}
