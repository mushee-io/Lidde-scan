"use client";
import { useState, useEffect, useRef } from "react";
import Header, { Glyph } from "../components/Header";
import "./tokens.css";
import { AssetRows, Footer, Skeleton, NativeAssetCard } from "../components/UI";
const addr = (t) =>
  t?.address_hash ||
  t?.hash ||
  (typeof t?.address === "string" ? t.address : null);
const short = (x) =>
  typeof x === "string" && x.length > 22
    ? x.slice(0, 12) + "…" + x.slice(-8)
    : x || "—";
const count = (x) => {
  try {
    return x == null ? "—" : BigInt(x).toLocaleString("en-US");
  } catch {
    return "—";
  }
};
const units = (x, d) => {
  try {
    if (x == null || d == null || Number(d) > 255) return "—";
    let n = BigInt(x),
      p = 10n ** BigInt(d),
      f = (((n % p) * 1000000n) / p)
        .toString()
        .padStart(6, "0")
        .replace(/0+$/, "");
    return (n / p).toLocaleString("en-US") + (f ? "." + f : "");
  } catch {
    return "—";
  }
};
const share = (v, s) => {
  try {
    if (v == null || s == null || BigInt(s) <= 0n) return "—";
    const n = (BigInt(v) * 10000n + BigInt(s) / 2n) / BigInt(s);
    if (n === 0n && BigInt(v) > 0n) return "<0.01%";
    return (Number(n) / 100).toFixed(2) + "%";
  } catch {
    return "—";
  }
};
function TokenIcon({ token }) {
  return (
    <span className="tokenicon">
      {(token.symbol || token.name || "?").slice(0, 2).toUpperCase()}
    </span>
  );
}
export default function Tokens() {
  const [q, setQ] = useState(""),
    [items, setItems] = useState(null),
    [detail, setDetail] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [tab, setTab] = useState("Holders"),
    [notice, setNotice] = useState("");
  const request = useRef(0);
  useEffect(() => {
    const p = new URLSearchParams(location.search),
      a = p.get("address"),
      v = p.get("q") || "";
    setQ(a || v);
    load(a || v, !!a);
  }, []);
  async function load(value, byAddress = false) {
    const id = ++request.current;
    setBusy(true);
    setError("");
    setNotice("");
    setDetail(null);
    setItems(null);
    try {
      const r = await fetch(
        "/api/tokens?" +
          (byAddress ? "address=" : "q=") +
          encodeURIComponent(value),
      );
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (id !== request.current) return;
      if (byAddress) {
        setDetail(j);
        setTab("Holders");
        history.replaceState(
          null,
          "",
          "/tokens?address=" + encodeURIComponent(value),
        );
      } else {
        setItems(j.items);
        history.replaceState(
          null,
          "",
          value ? "/tokens?q=" + encodeURIComponent(value) : "/tokens",
        );
      }
    } catch (e) {
      if (id === request.current) setError(e.message);
    } finally {
      if (id === request.current) setBusy(false);
    }
  }
  async function copy(value, label) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(label + " copied");
    } catch {
      setNotice("Could not copy. Select the address manually.");
    }
  }
  const token = detail?.token,
    address = addr(token);
  return (
    <>
      <Header active="Tokens" />
      <main id="content">
        <section className="dashboard-search">
          <div className="page-title">
            <h1>{token ? "Asset details" : "Explore assets"}</h1>
          </div>
          <form
            className="searchbox"
            onSubmit={(e) => {
              e.preventDefault();
              const v = q.trim();
              load(v, /^0x[0-9a-f]{40}$/i.test(v));
            }}
          >
            <Glyph name="search" size={23} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by token name, symbol or contract address"
              aria-label="Search tokens"
            />
            <button disabled={busy}>
              Search <Glyph name="arrow" size={16} />
            </button>
          </form>
        </section>
        {!token && (!q.trim() || /^(very|verychain)$/i.test(q.trim())) && (
          <NativeAssetCard />
        )}
        {busy && <Skeleton rows={4} />}
        {error && (
          <p className="error" role="alert">
            {error}. Try searching by contract address.
          </p>
        )}
        {items && (
          <section className="data-section token-directory">
            <div className="section-heading">
              <h2>Token directory</h2>
              <span className="token-detail-note">
                {items.length} results · first page
              </span>
            </div>
            <AssetRows items={items} />
          </section>
        )}
        {token && (
          <>
            <button
              className="link"
              onClick={() => {
                setQ("");
                load("");
              }}
            >
              ← All assets
            </button>
            <div className="token-profile">
              <aside className="token-identity">
                <TokenIcon token={token} />
                <h2>{token.symbol || token.name || "Token"}</h2>
                {detail.addressInfo?.is_verified === true && (
                  <span className="status success">
                    <Glyph name="check" size={14} /> Contract source published
                  </span>
                )}
                <p>{token.name || "Unnamed token"}</p>
                <button
                  className="token-action primary"
                  disabled={!address}
                  onClick={() => copy(address, "Contract address")}
                >
                  <Glyph name="copy" size={17} /> Copy contract address
                </button>
                <button
                  className="token-action"
                  onClick={() => copy(location.href, "Link")}
                >
                  Share asset <Glyph name="arrow" size={16} />
                </button>
                <div role="status" className="token-detail-note">
                  {notice}
                </div>
                <p className="token-detail-note">
                  VeryChain Mainnet · {token.type || "Token"}
                </p>
              </aside>
              <section className="token-overview">
                <div className="metrics">
                  {[
                    ["Total supply", units(token.total_supply, token.decimals)],
                    ["Holders", count(token.holders_count ?? token.holders)],
                    ["Decimals", count(token.decimals)],
                    ["Network", "VeryChain"],
                  ].map(([k, v]) => (
                    <article key={k}>
                      <small>{k}</small>
                      <strong>{v}</strong>
                    </article>
                  ))}
                </div>
                <div className="token-address">
                  <small>Contract address</small>
                  <div className="address-value">
                    <span className="mono">{address || "—"}</span>
                    <button
                      className="link"
                      disabled={!address}
                      aria-label="Copy contract address"
                      onClick={() => copy(address, "Contract address")}
                    >
                      <Glyph name="copy" size={18} />
                    </button>
                  </div>
                </div>
                <h3>Overview</h3>
                <dl>
                  {[
                    ["Project name", token.name],
                    [
                      "Creator address",
                      detail.addressInfo?.creator_address_hash,
                    ],
                    [
                      "Creation transaction",
                      detail.addressInfo?.creation_transaction_hash,
                    ],
                    ["Symbol", token.symbol],
                    ["Token standard", token.type],
                    ["Total supply", units(token.total_supply, token.decimals)],
                    ["Decimals", count(token.decimals)],
                    ["Network", "VeryChain Mainnet"],
                    ["Chain ID", "4613"],
                  ]
                    .filter(([k, v]) => v != null)
                    .map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                </dl>
                <p className="token-detail-note">
                  Data source: {detail.source}. Market pricing is not displayed
                  before launch.
                </p>
              </section>
            </div>
            <section className="data-section">
              <div className="tabs" role="tablist" aria-label="Asset data">
                {["Transactions", "Holders", "Contract", "Analytics"].map(
                  (t) => (
                    <button
                      role="tab"
                      onKeyDown={(e) => {
                        const tabs = [
                          ...e.currentTarget.parentElement.querySelectorAll(
                            "[role=tab]",
                          ),
                        ];
                        const i = tabs.indexOf(e.currentTarget);
                        if (
                          ["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                            e.key,
                          )
                        ) {
                          e.preventDefault();
                          const n =
                            e.key === "Home"
                              ? 0
                              : e.key === "End"
                                ? tabs.length - 1
                                : (i +
                                    (e.key === "ArrowRight"
                                      ? 1
                                      : tabs.length - 1)) %
                                  tabs.length;
                          tabs[n].focus();
                          tabs[n].click();
                        }
                      }}
                      tabIndex={tab === t ? 0 : -1}
                      aria-selected={tab === t}
                      className={tab === t ? "active" : ""}
                      key={t}
                      onClick={() => setTab(t)}
                    >
                      {t}
                    </button>
                  ),
                )}
              </div>
              {tab === "Holders" && (
                <div className="rowtable scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Address</th>
                        <th>Balance</th>
                        <th>% of total supply</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.holders?.map((h, i) => (
                        <tr key={addr(h.address) || i}>
                          <td>{i + 1}</td>
                          <td>
                            <a
                              className="link mono"
                              href={
                                "/?q=" +
                                encodeURIComponent(addr(h.address) || "")
                              }
                            >
                              {short(addr(h.address))}
                            </a>
                          </td>
                          <td>{units(h.value, token.decimals)}</td>
                          <td>{share(h.value, token.total_supply)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!detail.holders?.length && (
                    <p className="empty">
                      {detail.holders === null
                        ? "Holder data unavailable."
                        : "No indexed holders."}
                    </p>
                  )}
                </div>
              )}
              {tab === "Transactions" && (
                <div className="rowtable scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Transaction</th>
                        <th>From</th>
                        <th>To</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.transfers?.map((t, i) => (
                        <tr key={i}>
                          <td>
                            <a
                              className="link mono"
                              href={
                                "/?q=" +
                                encodeURIComponent(
                                  t.tx_hash || t.transaction_hash || "",
                                )
                              }
                            >
                              {short(t.tx_hash || t.transaction_hash)}
                            </a>
                          </td>
                          <td>{short(addr(t.from))}</td>
                          <td>{short(addr(t.to))}</td>
                          <td>{units(t.total?.value, token.decimals)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!detail.transfers?.length && (
                    <p className="empty">
                      {detail.transfers === null
                        ? "Transfer data unavailable."
                        : "No indexed transfers."}
                    </p>
                  )}
                </div>
              )}
              {tab === "Analytics" && (
                <div className="panel analytics-panel">
                  <span className="eyebrow">SUPPLY DISTRIBUTION</span>
                  <h3>Top indexed holders</h3>
                  <p>
                    Percentage of total supply held by each account on the first
                    indexed page. This is a current snapshot.
                  </p>
                  {detail.holders?.slice(0, 10).map((h, i) => (
                    <div className="distribution-row" key={i}>
                      <a
                        className="mono link"
                        href={
                          "/?q=" + encodeURIComponent(addr(h.address) || "")
                        }
                      >
                        {short(addr(h.address))}
                      </a>
                      <span className="distribution-track">
                        <span
                          style={{
                            width: ["—", "<0.01%"].includes(
                              share(h.value, token.total_supply),
                            )
                              ? "0%"
                              : share(h.value, token.total_supply),
                          }}
                        />
                      </span>
                      <span>{share(h.value, token.total_supply)}</span>
                    </div>
                  ))}
                  {!detail.holders?.length && (
                    <p>Distribution data is unavailable from the indexer.</p>
                  )}
                </div>
              )}
              {tab === "Contract" && (
                <div className="panel">
                  <dl>
                    {[
                      ["Address", address],
                      [
                        "Source verification",
                        detail.addressInfo?.is_verified === true
                          ? "Verified by VeryScan"
                          : "Not confirmed by upstream explorer",
                      ],
                      ["Compiler", detail.contractInfo?.compiler_version],
                      ["Standard", token.type],
                      ["Symbol", token.symbol],
                      ["Network", "VeryChain · 4613"],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="docbody">
                    <p className="token-detail-note">
                      Source verification is supplied by VeryScan and is not
                      independently checked by LiddeScan.
                    </p>
                    <a
                      className="link"
                      href={
                        "/discover?contract=" +
                        encodeURIComponent(address || "")
                      }
                    >
                      Inspect contract source <Glyph name="arrow" size={16} />
                    </a>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
        <Footer />
      </main>
    </>
  );
}
