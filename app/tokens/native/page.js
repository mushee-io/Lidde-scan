"use client";
import { useEffect, useState } from "react";
import Header, { Glyph } from "../../components/Header";
import { Footer, Skeleton, Copy, units, short } from "../../components/UI";
import NativeHolderTotal from "../../components/NativeHolderTotal";
import SupplyAnalytics from "../../components/SupplyAnalytics";
export default function NativeVery() {
  const [items, setItems] = useState([]),
    [cursor, setCursor] = useState(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [supply, setSupply] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    load(null, controller.signal);
    return () => controller.abort();
  }, []);
  async function load(next, signal) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(
        "/api/native" + (next ? "?" + new URLSearchParams(next) : ""),
        { signal },
      );
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (signal?.aborted) return;
      setItems((old) =>
        next
          ? [
              ...old,
              ...j.items.filter((i) => !old.some((a) => a.hash === i.hash)),
            ]
          : j.items,
      );
      setCursor(j.next_page_params);
      setSupply(j.total_supply);
    } catch (e) {
      if (e.name !== "AbortError") setError(e.message);
    } finally {
      if (!signal?.aborted) setBusy(false);
    }
  }
  return (
    <>
      <Header active="Tokens" />
      <main id="content">
        <section className="hero">
          <a className="link" href="/tokens">
            ← All assets
          </a>
          <div className="native-profile">
            <span className="native-emblem" aria-hidden="true">
              <img src="/brand/very.webp" alt="" />
            </span>
            <div>
              <span className="eyebrow">VERYCHAIN NATIVE ASSET</span>
              <h1>VERY</h1>
              <p>The native coin of VeryChain</p>
            </div>
          </div>
          <p>
            Used for network fees and native value transfers on VeryChain
            Mainnet.
          </p>
        </section>
        <section
          className="native-overview metrics"
          aria-label="Native asset overview"
        >
          <NativeHolderTotal />
          {[
            ["Network", "VeryChain"],
            ["Chain ID", "4613"],
            ["Asset type", "Native coin"],
          ].map(([label, value]) => (
            <article key={label}>
              <small>{label}</small>
              <strong>{value}</strong>
            </article>
          ))}
        </section>
        <div className="native-note">
          <Glyph name="block" size={20} />
          <p>
            VERY is the network’s native coin and has no ERC-20 contract
            address. Wrapped VERY is a separate token. Native VERY uses 18
            decimals.
          </p>
        </div>
        <section className="data-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">NATIVE COIN DISTRIBUTION</span>
              <h2>VERY holders</h2>
            </div>
            <span className="caption">
              {items.length
                ? items.length + " accounts loaded"
                : "Live indexed balances"}
            </span>
          </div>
          <p className="token-detail-note">
            Ranked by indexed VERY balance. Balances can lag the latest block.
            The total above is calculated from a complete scan of the native
            balance index. It includes contracts and counts addresses, not
            people. Scans refresh daily and span a time window rather than a
            single block.
            {supply
              ? ""
              : " Total supply and ownership percentages are unavailable."}
          </p>
          {error && (
            <div className="error" role="alert">
              {error}
              <button
                className="link"
                disabled={busy}
                onClick={() => load(items.length ? cursor : null)}
              >
                Retry <Glyph name="arrow" size={14} />
              </button>
            </div>
          )}
          {items.length > 0 && (
            <div className="rowtable scroll">
              <table>
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Account</th>
                    <th>Balance</th>
                    <th>Transactions sent</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((a, i) => (
                    <tr key={a.hash}>
                      <td>{i + 1}</td>
                      <td>
                        <span className="holder-address">
                          <a
                            className="link mono"
                            href={"/?q=" + encodeURIComponent(a.hash)}
                          >
                            {short(a.hash)}
                          </a>
                          <Copy value={a.hash} />
                        </span>
                      </td>
                      <td>{units(a.coin_balance, 18)} VERY</td>
                      <td>
                        {a.transactions_count == null
                          ? "—"
                          : Number(a.transactions_count).toLocaleString(
                              "en-US",
                            )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {busy && <Skeleton rows={items.length ? 1 : 4} />}{" "}
          {!busy && !error && !items.length && (
            <p className="empty">No native holder balances are available.</p>
          )}
          {cursor && !busy && !error && (
            <button className="load-more" onClick={() => load(cursor)}>
              Load more holders <Glyph name="arrow" size={16} />
            </button>
          )}
        </section>
        <SupplyAnalytics />
        <Footer />
      </main>
    </>
  );
}
