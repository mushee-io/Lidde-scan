"use client";
import { useEffect, useRef, useState } from "react";
import Header, { Glyph } from "./components/Header";
import {
  Search,
  AssetRows,
  Footer,
  Detail,
  Skeleton,
  NativeAssetCard,
} from "./components/UI";
import { useLiveResource, RefreshStatus } from "./components/LiveResource";
import SupplyAnalytics from "./components/SupplyAnalytics";
const num = (x) => {
  try {
    return x == null ? "—" : BigInt(x).toLocaleString("en-US");
  } catch {
    return "—";
  }
};
const amount = (x, d = 18) => {
  try {
    if (x == null) return "—";
    const n = BigInt(x),
      p = 10n ** BigInt(d),
      f = (((n % p) * 1000000n) / p)
        .toString()
        .padStart(6, "0")
        .replace(/0+$/, "");
    return (n / p).toLocaleString("en-US") + (f ? "." + f : ".0");
  } catch {
    return "—";
  }
};
const short = (x) =>
  typeof x === "string" && x.length > 22
    ? x.slice(0, 10) + "…" + x.slice(-6)
    : x || "—";
const stamp = (x) => {
  try {
    return new Date(Number(BigInt(x)) * 1000).toLocaleString("en-GB", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "—";
  }
};
const addr = (t) => t?.address_hash || t?.address || t?.hash;
function Metric({ label, value, icon, note, wide }) {
  return (
    <article className={wide ? "metric-wide" : ""}>
      <div className="metric-label">
        <span>{label}</span>
        <Glyph name={icon} />
      </div>
      <strong title={String(value)}>
        {value === "—" ? <span className="unknown-value">—</span> : value}
      </strong>
      {note && <small className="metric-note">{note}</small>}
    </article>
  );
}
export default function Page() {
  const live = useLiveResource("/api/explorer", 5000);
  const data = live.data;
  const connected =
    !!data?.connected &&
    !live.error &&
    Date.now() - Date.parse(data.updated_at) < 45000;
  const [assets, setAssets] = useState(null),
    [q, setQ] = useState(""),
    [detail, setDetail] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [view, setView] = useState("Overview");
  const request = useRef(0);
  useEffect(() => {
    let active = true;
    fetch("/api/tokens")
      .then((r) => r.json())
      .then((j) => {
        if (active) setAssets(Array.isArray(j.items) ? j.items : []);
      })
      .catch(() => {
        if (active) setAssets([]);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const p = new URLSearchParams(location.search),
      v = p.get("view"),
      query = p.get("q");
    if (v === "Blocks" || v === "Transactions") setView(v);
    if (query) {
      setQ(query);
      search(query);
    }
  }, []);
  async function search(value) {
    value = String(value || "").trim();
    if (!value) return;
    const id = ++request.current;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/explorer?q=" + encodeURIComponent(value));
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (id === request.current) {
        if (j.kind === "Address") {
          location.href = "/address?address=" + encodeURIComponent(j.address);
          return;
        }
        if (j.kind === "Transaction") {
          location.href = "/transaction?hash=" + encodeURIComponent(j.hash);
          return;
        }
        setDetail(j);
        setView("Details");
        history.replaceState(null, "", "/?q=" + encodeURIComponent(value));
      }
    } catch (e) {
      if (id === request.current) setError(e.message);
    } finally {
      if (id === request.current) setBusy(false);
    }
  }
  function submit(e) {
    e.preventDefault();
    const v = q.trim();
    if (!v) return;
    if (!/^0x/i.test(v) && !/^[0-9]+$/.test(v)) {
      location.href = "/tokens?q=" + encodeURIComponent(v);
      return;
    }
    search(v);
  }
  function go(v) {
    request.current++;
    setBusy(false);
    setView(v);
    setDetail(null);
    setError("");
    history.replaceState(null, "", v === "Overview" ? "/" : "/?view=" + v);
  }
  const blocks = data?.blocks || [],
    txs = blocks
      .flatMap((b) => b.transactions || [])
      .filter((t) => typeof t === "object");
  const interval =
    blocks.length > 1
      ? (() => {
          try {
            const seconds = Number(
              BigInt(blocks[0].timestamp) -
                BigInt(blocks[blocks.length - 1].timestamp),
            );
            const gaps = Number(
              BigInt(blocks[0].number) -
                BigInt(blocks[blocks.length - 1].number),
            );
            return seconds >= 0 && gaps > 0 ? seconds / gaps : null;
          } catch {
            return null;
          }
        })()
      : null;
  const link = (value, label) => (
    <button className="link mono" onClick={() => search(value)}>
      {label || short(value)}
    </button>
  );
  return (
    <>
      <Header active={view} onView={go} />
      <main id="content" className="dashboard">
        <RefreshStatus {...live} />
        <section className="dashboard-search">
          <div className="page-title">
            <div>
              <span className="eyebrow">THE VERYCHAIN EXPLORER</span>
              <h1>
                {view === "Overview"
                  ? "Search on VeryChain"
                  : view === "Details"
                    ? "Explore the details"
                    : view === "Blocks"
                      ? "Explore blocks"
                      : "Explore transactions"}
              </h1>
            </div>
            <span className="live-label">
              <i className={connected ? "online" : "offline"} />
              {connected
                ? "Network online"
                : data
                  ? "Network unavailable"
                  : "Connecting"}
            </span>
          </div>
          <Search
            value={q}
            onChange={setQ}
            onSubmit={submit}
            busy={busy}
            assets={assets || []}
          />
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </section>
        {view === "Overview" && (
          <>
            <div className="network-strip">
              <span className="network-symbol">
                <Glyph name="block" size={19} />
              </span>
              <div>
                <b>Explore the VeryChain ecosystem</b>
                <span>
                  <i className={connected ? "online" : "offline"} />
                  {connected
                    ? "Connected"
                    : data
                      ? "Connection unavailable"
                      : "Connecting"}{" "}
                  <span className="strip-divider">/</span> Chain ID 4613
                </span>
              </div>
              <a className="link" href="/discover">
                Discover assets <Glyph name="arrow" size={16} />
              </a>
            </div>
            <div className="section-heading stats-heading">
              <h2>Network at a glance</h2>
              <span className="caption">
                Live RPC data · Refreshes every 5s
              </span>
            </div>
            <section
              className="dashboard-metrics metrics"
              aria-label="Network statistics"
            >
              <Metric
                wide
                label="Latest block height"
                value={num(data?.head)}
                icon="block"
                note="The latest state of VeryChain"
              />
              <Metric
                wide
                label="Network transaction activity"
                value={blocks.length ? num(txs.length) : "—"}
                icon="activity"
                note={
                  blocks.length
                    ? "Transactions across " + blocks.length + " sampled blocks"
                    : "Waiting for recent block sample"
                }
              />
              <Metric
                label="Current gas price"
                value={data?.gas ? amount(data.gas, 9) + " Gwei" : "—"}
                icon="gas"
                note="Current RPC estimate"
              />
              <Metric
                label="Average block time"
                value={interval == null ? "—" : interval.toFixed(1) + " s"}
                icon="clock"
                note="Calculated from recent block sample"
              />
              <Metric
                label="Latest block transactions"
                value={
                  blocks.length ? num(blocks[0].transactions?.length) : "—"
                }
                icon="activity"
                note="Transactions in the newest sampled block"
              />
              <Metric
                label="Network status"
                value={
                  connected
                    ? "Operational"
                    : data
                      ? "Unavailable"
                      : "Connecting"
                }
                icon="block"
                note="VeryChain Mainnet · 4613"
              />
            </section>
            <section className="data-section">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">THE ECOSYSTEM</span>
                  <h2>Discover assets</h2>
                </div>
                <a className="link" href="/tokens">
                  All assets <Glyph name="arrow" size={16} />
                </a>
              </div>
              <NativeAssetCard />
              {assets === null ? (
                <Skeleton />
              ) : (
                <AssetRows items={assets.slice(0, 5)} />
              )}
            </section>
            <div className="activity-heading">
              <div>
                <span className="eyebrow">ONCHAIN, IN REAL TIME</span>
                <h2>Follow the network</h2>
              </div>
              <span className="caption">Recent blocks and transactions</span>
            </div>
          </>
        )}
        {(view === "Overview" || view === "Blocks") && (
          <section className="data-section">
            <div className="section-heading">
              <h2>Latest blocks</h2>
              {view === "Overview" && (
                <button className="link" onClick={() => go("Blocks")}>
                  Explore blocks <Glyph name="arrow" size={16} />
                </button>
              )}
            </div>
            <div className="panel rowtable scroll">
              <table>
                <thead>
                  <tr>
                    <th>Block</th>
                    <th>Timestamp</th>
                    <th>Transactions</th>
                    <th>Validator / miner</th>
                  </tr>
                </thead>
                <tbody>
                  {blocks.map((b) => (
                    <tr key={b.hash}>
                      <td>
                        {link(BigInt(b.number).toString(), "#" + num(b.number))}
                      </td>
                      <td>{stamp(b.timestamp)}</td>
                      <td>{b.transactions?.length ?? "—"}</td>
                      <td>{b.miner ? link(b.miner) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!blocks.length && (
                <div className="empty">
                  {data ? "No block data available." : <Skeleton />}
                </div>
              )}
            </div>
          </section>
        )}
        {(view === "Overview" || view === "Transactions") && (
          <section className="data-section">
            <div className="section-heading">
              <h2>Latest transactions</h2>
              {view === "Overview" && (
                <button className="link" onClick={() => go("Transactions")}>
                  Explore transactions <Glyph name="arrow" size={16} />
                </button>
              )}
            </div>
            <div className="panel rowtable scroll">
              <table>
                <thead>
                  <tr>
                    <th>Transaction</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {txs.slice(0, view === "Overview" ? 8 : 100).map((t) => (
                    <tr key={t.hash}>
                      <td>{link(t.hash)}</td>
                      <td>{link(t.from)}</td>
                      <td>{t.to ? link(t.to) : "Contract creation"}</td>
                      <td>{amount(t.value)} VERY</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!txs.length && (
                <div className="empty">
                  {data ? "No recent transactions available." : <Skeleton />}
                </div>
              )}
            </div>
          </section>
        )}
        {detail && view === "Details" && (
          <section className="data-section">
            <div className="section-heading">
              <h2>{detail.kind} details</h2>
              <button className="link" onClick={() => go("Overview")}>
                Back to overview <Glyph name="arrow" size={16} />
              </button>
            </div>
            <Detail detail={detail} />
          </section>
        )}
        {view === "Overview" && <SupplyAnalytics />}
        <Footer />
      </main>
    </>
  );
}
