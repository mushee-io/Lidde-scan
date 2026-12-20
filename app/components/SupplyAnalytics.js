"use client";
import { useLiveResource } from "./LiveResource";
export default function SupplyAnalytics() {
  const { data, error, refresh, refreshing } = useLiveResource(
    "/api/supply",
    300000,
  );
  const metrics = [
    ["Maximum supply", data?.maximum_supply],
    ["Total supply (reported)", data?.reported_total_supply],
    ["On-chain supply (verified)", data?.onchain_total_supply],
    ["Circulating supply", data?.circulating_supply],
    ["In circulation", data?.circulation_percentage],
    ["Non-circulating supply", data?.non_circulating_supply],
  ];
  return (
    <section className="data-section">
      <div className="section-heading">
        <h2>VERY supply</h2>
        <button className="link" disabled={refreshing} onClick={refresh}>
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      <div className="metrics">
        {metrics.map(([label, value]) => (
          <article key={label}>
            <small>{label}</small>
            <strong
              title={
                value
                  ? BigInt(value).toLocaleString("en-US") + " VERY"
                  : "Not available"
              }
            >
              {value
                ? BigInt(value).toLocaleString("en-US")
                : data
                  ? "Not available"
                  : "Loading…"}
            </strong>
          </article>
        ))}
      </div>
      {error && (
        <p role="status">
          Supply data unavailable. Last loaded figures retained.
        </p>
      )}
      {data && (
        <details>
          <summary className="link">
            Sources and calculation methodology · Reviewed {data.reviewed_at}
          </summary>
          <p>{data.methodology}</p>
          <p>
            {data.source_check_status}
            {data.source_checked_at
              ? " · Checked " + new Date(data.source_checked_at).toISOString()
              : ""}
          </p>
          {data.exclusions.map((x) => (
            <p key={x.category}>
              <b>{x.category}:</b> {x.status}
            </p>
          ))}
          <p>
            Source policy updated {data.source_updated_at}. Independently
            reconciled on-chain total: unavailable.
          </p>
          <div className="sectiontabs">
            {data.sources.map((s) => (
              <a
                key={s.url}
                className="link"
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {s.label} ↗
              </a>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
