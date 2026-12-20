"use client";
import { useEffect, useState } from "react";
import { useLiveResource } from "./LiveResource";
export function useHolderSummary() {
  const live = useLiveResource("/api/native/summary", 60000);
  return {
    summary: live.data,
    unavailable: !!live.error,
    refresh: live.refresh,
    refreshing: live.refreshing,
  };
}
export default function NativeHolderTotal() {
  const { summary, unavailable, refresh, refreshing } = useHolderSummary();
  return (
    <article className="native-holder-total">
      <small>Total VERY holders</small>
      <button className="link" onClick={refresh} disabled={refreshing}>
        {refreshing ? "Refreshing…" : "Refresh"}
      </button>
      <strong aria-live="polite">
        {summary
          ? summary.total_holders.toLocaleString("en-US")
          : unavailable
            ? "Preparing index"
            : "Counting…"}
      </strong>
      <span className="metric-note">
        Unique addresses, not individual users · Snapshot sync
      </span>
      {summary && (
        <p className="snapshot-time">
          {summary.stale ? "Last complete scan" : "Updated"}{" "}
          {new Date(summary.completed_at).toLocaleString("en-GB", {
            year: "numeric",
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            timeZone: "UTC",
          })}{" "}
          UTC
          <span className="snapshot-range">
            Reported index head at completion:{" "}
            {summary.index_head_at_completion?.number ||
              "Not recorded for this snapshot"}
            . Rolling scan; no single exact snapshot block.
          </span>
          {summary.stale ? " · Refresh overdue" : ""}
          {unavailable || summary.source_status === "fallback"
            ? " · Last saved snapshot"
            : ""}
        </p>
      )}
    </article>
  );
}
