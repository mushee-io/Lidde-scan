"use client";
import { useEffect, useState } from "react";
import Header, { Glyph } from "../components/Header";
import { AssetRows, Footer, Skeleton, TokenIcon } from "../components/UI";
const addr = (t) => t?.address_hash || t?.hash || t?.address;
const short = (x) =>
  typeof x === "string" && x.length > 24
    ? x.slice(0, 12) + "…" + x.slice(-8)
    : x || "—";
const count = (x) => {
  try {
    return x == null ? "—" : BigInt(x).toLocaleString();
  } catch {
    return "—";
  }
};
export default function Discover() {
  const [mode, setMode] = useState("markets"),
    [q, setQ] = useState(""),
    [data, setData] = useState(null),
    [err, setErr] = useState(""),
    [loading, setLoading] = useState(false),
    [sort, setSort] = useState("listed");
  useEffect(() => {
    const c = new URLSearchParams(location.search).get("contract");
    if (c) {
      setQ(c);
      setMode("contract");
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    if (mode === "contract") {
      const c = new URLSearchParams(location.search).get("contract");
      if (c) {
        load(mode, c, controller.signal);
      } else {
        setData(null);
        setErr("");
        setLoading(false);
      }
      return () => controller.abort();
    }
    load(mode, "", controller.signal);
    return () => controller.abort();
  }, [mode]);
  async function load(m, value, signal) {
    setLoading(true);
    setErr("");
    setData(null);
    try {
      const r = await fetch(
        "/api/discover?mode=" + m + "&q=" + encodeURIComponent(value),
        { signal },
      );
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (!signal?.aborted) setData(j);
    } catch (e) {
      if (!signal?.aborted) setErr(e.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }
  const tokens = [...(data?.items || [])];
  if (sort === "holders")
    tokens.sort(
      (a, b) =>
        Number(b.holders_count ?? b.holders ?? -1) -
        Number(a.holders_count ?? a.holders ?? -1),
    );
  if (sort === "market")
    tokens.sort(
      (a, b) =>
        Number(b.circulating_market_cap ?? -1) -
        Number(a.circulating_market_cap ?? -1),
    );
  const c = data?.contract,
    a = data?.address;
  return (
    <>
      <Header active="Discover" />
      <main id="content">
        <section className="hero">
          <span className="eyebrow">VERYCHAIN DISCOVERY</span>
          <h1>Explore the ecosystem</h1>
          <p>
            Discover assets, NFT collections and smart contracts in one place.
          </p>
          <div className="sectiontabs">
            {[
              ["markets", "Assets"],
              ["nfts", "NFTs"],
              ["contract", "Contracts"],
            ].map(([v, label]) => (
              <button
                key={v}
                className={mode === v ? "active" : ""}
                onClick={() => {
                  history.replaceState(null, "", "/discover");
                  setQ("");
                  setMode(v);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load(mode, q);
            }}
          >
            <Glyph name="search" size={22} />
            <input
              aria-label="Search discovery"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={
                mode === "contract"
                  ? "Enter a contract address"
                  : "Search by name or symbol"
              }
            />
            <button disabled={loading}>Search ↗</button>
          </form>
        </section>
        {loading && <Skeleton rows={4} />}
        {err && (
          <p role="alert" className="error">
            {err}. The upstream service may be unavailable.
          </p>
        )}
        {mode === "markets" && data && (
          <>
            <div className="metrics">
              {[
                ["Indexed results", count(tokens.length)],
                ["Network", "VeryChain"],
              ].map(([k, v]) => (
                <article key={k}>
                  <small>{k}</small>
                  <strong>{v}</strong>
                </article>
              ))}
            </div>
            <section className="panel">
              <div className="panelhead">
                <h2>Asset discovery</h2>
                <label>
                  Sort{" "}
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="listed">Indexer order</option>
                    <option value="holders">Holders</option>
                  </select>
                </label>
              </div>
              <div className="discovery-rows">
                <AssetRows items={tokens} />
              </div>
              <p className="empty">
                First indexed page only. Market prices are not displayed before
                launch. Rankings are limited to these results, not the entire
                chain.
              </p>
            </section>
          </>
        )}
        {mode === "nfts" && data && (
          <section>
            <div className="section-heading gallery-heading">
              <h2>NFT collections</h2>
              <span className="caption">{tokens.length} indexed results</span>
            </div>
            <div className="assetgrid">
              {tokens.map((t, i) => (
                <a
                  className="collection"
                  key={addr(t) || i}
                  href={"/tokens?address=" + encodeURIComponent(addr(t) || "")}
                >
                  <div className="collection-art">
                    {typeof t.icon_url === "string" &&
                    t.icon_url.startsWith("https://") ? (
                      <img
                        src={t.icon_url}
                        alt={t.name || "Collection artwork"}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <span aria-hidden="true">
                        {(t.symbol || t.name || "NFT")
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="collection-body">
                    <TokenIcon token={t} />
                    <h3>{t.name || "Unnamed collection"}</h3>
                    <p>
                      {t.type} · {t.symbol || "Collection"}
                    </p>
                    <div className="collection-meta">
                      <span>
                        <small>Holders</small>
                        <strong>{count(t.holders_count ?? t.holders)}</strong>
                      </span>
                      <span>
                        <small>Supply</small>
                        <strong>{count(t.total_supply)}</strong>
                      </span>
                    </div>
                  </div>
                </a>
              ))}
            </div>
            {!tokens.length && (
              <p className="empty">No matching collections returned.</p>
            )}
          </section>
        )}
        {mode === "contract" && data && (
          <section className="panel">
            <div className="panelhead">
              <h2>Contract inspection</h2>
              <span className="badgeplain">
                {c?.is_verified === true || a?.is_verified === true
                  ? "Verified by upstream explorer"
                  : "Verification not confirmed"}
              </span>
            </div>
            <dl>
              {[
                ["Address", q],
                ["Name", c?.name || a?.name],
                ["Compiler", c?.compiler_version],
                [
                  "Contract",
                  a?.is_contract === true
                    ? "Yes"
                    : a?.is_contract === false
                      ? "No"
                      : "Unknown",
                ],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v || "—"}</dd>
                </div>
              ))}
            </dl>
            <div className="docbody">
              {typeof c?.source_code === "string" && (
                <>
                  <h3>Published source code</h3>
                  <pre className="codepanel">{c.source_code}</pre>
                </>
              )}
              {c?.abi && (
                <>
                  <h3>ABI</h3>
                  <pre className="codepanel">
                    {JSON.stringify(c.abi, null, 2)}
                  </pre>
                </>
              )}
              <p>
                Source and verification status are supplied by VeryScan, not
                independently verified by LiddeScan.
              </p>
            </div>
          </section>
        )}
        <Footer />
      </main>
    </>
  );
}
