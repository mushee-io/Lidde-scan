"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import Header from "../components/Header";
import { Footer, Copy, Skeleton } from "../components/UI";
import { useLiveResource, RefreshStatus } from "../components/LiveResource";
import {
  WalletLink,
  TxLink,
  BlockLink,
  ExactAmount,
  UtcTime,
  Age,
  Direction,
  TxStatus,
  ItemLogo,
  VeryIcon,
} from "../components/AccountUi";
import {
  direction,
  filterTransactions,
  addressOf,
  integer,
} from "../lib/account.mjs";
const tabs = [
  ["transactions", "Transactions"],
  ["token-transfers", "Token Transfers"],
  ["internal-transactions", "Internal Transactions"],
  ["holdings", "Token Holdings"],
  ["nfts", "NFTs"],
  ["analytics", "Analytics"],
];
export default function AddressPage() {
  const [address, setAddress] = useState(null);
  useEffect(
    () => setAddress(new URLSearchParams(location.search).get("address") || ""),
    [],
  );
  return address === null ? (
    <>
      <Header />
      <main id="content">
        <Skeleton />
      </main>
    </>
  ) : /^0x[\da-f]{40}$/i.test(address) ? (
    <Wallet key={address.toLowerCase()} address={address} />
  ) : (
    <>
      <Header />
      <main id="content">
        <p className="error">Enter a valid wallet address.</p>
        <a className="link" href="/">
          Search explorer
        </a>
      </main>
    </>
  );
}
function Wallet({ address }) {
  const overview = useLiveResource("/api/account?address=" + address, 15000),
    data = overview.data,
    [section, setSection] = useState("transactions"),
    [cursor, setCursor] = useState(null),
    [history, setHistory] = useState([]),
    [filter, setFilter] = useState("all"),
    [query, setQuery] = useState(""),
    [qr, setQr] = useState(null);
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(address, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 160,
    }).then((url) => {
      if (active) setQr(url);
    });
    return () => {
      active = false;
    };
  }, [address]);
  const metrics = data?.metrics;
  function tab(value) {
    setSection(value);
    setCursor(null);
    setHistory([]);
    setFilter("all");
    setQuery("");
  }
  const stats = [
    [
      "Total transactions (indexed)",
      metrics?.scope === "complete_indexed_external_history"
        ? metrics.count
        : "Not available (page sample)",
    ],
    [
      "Outgoing transaction nonce",
      data?.nonce == null ? null : BigInt(data.nonce).toString(),
    ],
    ["Indexed token contracts", data?.holdings_count ?? null],
    [
      "Account type",
      data?.is_contract == null
        ? null
        : data.is_contract
          ? "Smart contract"
          : "Externally owned account",
    ],
  ];
  return (
    <>
      <Header />
      <main id="content">
        <section className="hero">
          <a href="/" className="link">
            ← Explorer overview
          </a>
          <h1>Wallet overview</h1>
          <div className="wallet-identity">
            <div>
              <div className="wallet-address">
                <WalletLink value={address} full />
              </div>
              <h2>
                <ExactAmount native value={data?.balance} />
              </h2>
              <p>
                Native VERY balance ·{" "}
                {data?.block_number ? (
                  <>
                    <BlockLink number={data.block_number} /> (RPC)
                  </>
                ) : (
                  "Waiting for RPC data"
                )}
              </p>
            </div>
            {qr && (
              <details className="wallet-qr">
                <summary className="link">Wallet QR code</summary>
                <img
                  src={qr}
                  alt={"QR code for " + address}
                  width="160"
                  height="160"
                />
              </details>
            )}
          </div>
        </section>
        <RefreshStatus {...overview} />
        {!data && overview.refreshing && <Skeleton rows={2} />}
        <section className="metrics">
          {stats.map(([k, v]) => (
            <article key={k}>
              <small>{k}</small>
              <strong title={String(v ?? "Not available")}>
                {v ?? "Not available"}
              </strong>
            </article>
          ))}
        </section>
        <section className="panel account-metrics">
          <div className="panelhead">
            <h2>Wallet activity</h2>
            <span className="caption">
              {metrics?.scope === "complete_indexed_external_history"
                ? "Complete returned indexed history"
                : "Latest indexed page sample"}
            </span>
          </div>
          <p className="docbody">
            Counts and amounts below cover{" "}
            {metrics?.scope === "complete_indexed_external_history"
              ? "all external transactions returned by the current index"
              : "only the overview’s loaded external transaction page"}
            . They exclude internal flows; indexer coverage may be incomplete.
            SELF transfers count as both incoming and outgoing. Failed transfers
            do not increase received or sent value; their fees still count when
            supplied.
          </p>
          <dl>
            {[
              ["Incoming transactions", metrics?.incoming],
              ["Outgoing transactions", metrics?.outgoing],
              ["Self-transfers", metrics?.self],
              [
                "Total VERY received",
                <ExactAmount key="received" value={metrics?.received} />,
              ],
              [
                "Total VERY sent",
                <ExactAmount key="sent" value={metrics?.sent} />,
              ],
              [
                "Network fees paid",
                <ExactAmount key="fees" value={metrics?.fees} />,
              ],
              [
                "First recorded transaction",
                metrics?.first ? (
                  <UtcTime value={metrics.first} />
                ) : metrics?.scope === "loaded_page" ? (
                  "Not available from this sample"
                ) : (
                  "Not available"
                ),
              ],
              [
                "Latest indexed transaction",
                metrics?.latest ? (
                  <UtcTime value={metrics.latest} />
                ) : (
                  "Not available"
                ),
              ],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v ?? "Not available"}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="tabs" role="tablist" aria-label="Wallet sections">
          {tabs.map(([key, label], i) => (
            <button
              key={key}
              id={"wallet-tab-" + key}
              role="tab"
              aria-selected={section === key}
              aria-controls="wallet-panel"
              tabIndex={section === key ? 0 : -1}
              onClick={() => tab(key)}
              onKeyDown={(e) => {
                if (
                  ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)
                ) {
                  e.preventDefault();
                  const n =
                    e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? tabs.length - 1
                        : (i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) %
                          tabs.length;
                  tab(tabs[n][0]);
                  document.getElementById("wallet-tab-" + tabs[n][0])?.focus();
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <section
          id="wallet-panel"
          role="tabpanel"
          aria-labelledby={"wallet-tab-" + section}
        >
          {section === "analytics" ? (
            <>
              <h2>Indexed activity analytics</h2>
              <p>
                The overview shows external-transfer totals with its coverage
                scope. A complete lifetime series cannot be calculated from one
                page of indexer history. No synthetic chart is generated.
              </p>
            </>
          ) : (
            <WalletSection
              key={section + ":" + (cursor || "first")}
              address={address}
              section={section}
              cursor={cursor}
              history={history}
              setHistory={setHistory}
              setCursor={setCursor}
              filter={filter}
              setFilter={setFilter}
              query={query}
              setQuery={setQuery}
              nativeBalance={data?.balance}
            />
          )}
        </section>
        <Footer />
      </main>
    </>
  );
}
function WalletSection({
  address,
  section,
  cursor,
  history,
  setHistory,
  setCursor,
  filter,
  setFilter,
  query,
  setQuery,
  nativeBalance,
}) {
  const live = useLiveResource(
      "/api/account?address=" +
        address +
        "&section=" +
        section +
        (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
      cursor ? 60000 : 15000,
    ),
    data = live.data;
  const raw = data?.items || [],
    items = [
      ...new Map(
        raw.map((t, i) => [
          section === "transactions"
            ? t.hash
            : section === "internal-transactions"
              ? t.transaction_hash + ":" + t.index
              : section === "token-transfers"
                ? t.transaction_hash +
                  ":" +
                  t.log_index +
                  ":" +
                  (t.total?.token_id || "")
                : section === "nfts"
                  ? t.token?.address_hash + ":" + t.id
                  : i,
          t,
        ]),
      ).values(),
    ];
  const displayed =
    section === "transactions"
      ? filterTransactions(items, { filter, query, account: address })
      : items;
  return (
    <>
      <RefreshStatus {...live} />
      {section === "internal-transactions" && (
        <p className="token-detail-note">
          VeryScan indexed traces are available here. Public RPC tracing is
          unavailable; completeness of internal calls cannot be independently
          verified. Internal gas usage is not a separate fee paid by this
          wallet.
        </p>
      )}
      {section === "transactions" && (
        <div className="history-controls">
          <label>
            Filter{" "}
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All transactions</option>
              <option value="in">Incoming</option>
              <option value="out">Outgoing</option>
              <option value="success">Successful</option>
              <option value="failed">Failed</option>
              <option value="contracts">Contract interactions</option>
            </select>
          </label>
          <input
            aria-label="Search loaded transaction page"
            placeholder="Search loaded page by hash, address or block"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className="caption">
            Filters and search apply to this loaded page. Use Token Transfers
            for token events.
          </span>
        </div>
      )}
      {!data && live.refreshing && <Skeleton rows={3} />}{" "}
      {data && section === "transactions" && (
        <div className="rowtable scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Transaction",
                  "Type",
                  "Block",
                  "Date (UTC)",
                  "Age",
                  "From",
                  "To",
                  "Direction",
                  "Value",
                  "Actual fee",
                  "Status",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {displayed.map((t) => (
                <tr key={t.hash}>
                  <td>
                    <TxLink hash={t.hash} />
                  </td>
                  <td>{t.method || t.transaction_type}</td>
                  <td>
                    <BlockLink number={t.block_number} />
                  </td>
                  <td>
                    <UtcTime value={t.timestamp} />
                  </td>
                  <td>
                    <Age value={t.timestamp} />
                  </td>
                  <td>
                    <WalletLink value={t.from} />
                  </td>
                  <td>
                    <WalletLink value={t.to} />
                  </td>
                  <td>
                    <Direction value={direction(t, address)} />
                  </td>
                  <td>
                    <ExactAmount value={t.value} />
                  </td>
                  <td>
                    <ExactAmount value={t.fee_value} />
                  </td>
                  <td>
                    <TxStatus value={t.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data &&
        ["token-transfers", "internal-transactions"].includes(section) && (
          <div className="rowtable scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Transaction",
                    "Type",
                    "Block",
                    "Date (UTC)",
                    "From",
                    "To",
                    "Direction",
                    "Value",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((t, i) => (
                  <tr
                    key={
                      t.transaction_hash + ":" + (t.log_index ?? t.index ?? i)
                    }
                  >
                    <td>
                      <TxLink hash={t.transaction_hash} />
                    </td>
                    <td>{t.token?.type || t.type}</td>
                    <td>
                      <BlockLink number={t.block_number} />
                    </td>
                    <td>
                      <UtcTime value={t.timestamp} />
                    </td>
                    <td>
                      <WalletLink value={t.from} />
                    </td>
                    <td>
                      <WalletLink value={t.to} />
                    </td>
                    <td>
                      <Direction value={direction(t, address)} />
                    </td>
                    <td>
                      {section === "token-transfers" ? (
                        <>
                          <a
                            className="link"
                            href={"/tokens?address=" + t.token?.address_hash}
                          >
                            {t.token?.name || t.token?.symbol || "Token"}
                          </a>
                          <br />
                          {t.token?.type === "ERC-20" ? (
                            <ExactAmount
                              value={t.total?.value}
                              decimals={t.token?.decimals ?? null}
                              symbol={t.token?.symbol || "tokens"}
                            />
                          ) : (
                            <span>
                              Token ID{" "}
                              {t.total?.token_id ??
                                t.total?.token_ids?.join(", ") ??
                                "Not available"}{" "}
                              · {t.total?.value ?? "1"} item(s)
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          <ExactAmount value={t.value} />
                          {t.success === false && (
                            <span className="status failed">Reverted</span>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      {data && section === "holdings" && (
        <>
          <p className="token-detail-note">
            Indexed token balances. Reliable market prices are unavailable; no
            market value is estimated.
          </p>
          <div className="holding-grid">
            <article className="panel holding">
              <VeryIcon />
              <h3>VERY</h3>
              <p>Native coin · 18 decimals</p>
              <ExactAmount value={nativeBalance} />
              <p>No ERC-20 contract</p>
            </article>
            {items.map((h, i) => (
              <article
                className="panel holding"
                key={h.token?.address_hash + ":" + (h.token_id ?? i)}
              >
                <ItemLogo token={h.token} />
                <h3>
                  <a
                    className="link"
                    href={"/tokens?address=" + h.token?.address_hash}
                  >
                    {h.token?.name || "Unnamed token"}
                  </a>
                </h3>
                <p>
                  {h.token?.symbol || "—"} · {h.token?.type} · Decimals{" "}
                  {h.token?.decimals ?? "Not applicable"}
                </p>
                {h.token?.type === "ERC-20" ? (
                  <ExactAmount
                    value={h.value}
                    decimals={h.token?.decimals ?? null}
                    symbol={h.token?.symbol || "tokens"}
                  />
                ) : (
                  <span>
                    Token ID {h.token_id ?? "Not available"} ·{" "}
                    {h.value ?? "Not available"} item(s)
                  </span>
                )}
                <div className="mono wrap">
                  <a
                    className="link"
                    href={"/tokens?address=" + h.token?.address_hash}
                  >
                    {h.token?.address_hash}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      {data && section === "nfts" && (
        <div className="assetgrid">
          {items.map((n, i) => (
            <article
              className="collection"
              key={n.token?.address_hash + ":" + n.id + ":" + i}
            >
              <div className="collection-art">
                {typeof n.image_url === "string" &&
                n.image_url.startsWith("https://") ? (
                  <img
                    src={n.image_url}
                    alt={n.metadata?.name || n.token?.name || "NFT"}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => (e.currentTarget.hidden = true)}
                  />
                ) : (
                  <span>NFT</span>
                )}
              </div>
              <div className="collection-body">
                <h3>
                  <a
                    href={"/tokens?address=" + n.token?.address_hash}
                    className="link"
                  >
                    {n.token?.name || "Collection"}
                  </a>
                </h3>
                <p>
                  {n.token_type} · Token #{n.id}
                </p>
                <p>Indexed quantity: {n.value ?? "Not available"}</p>
              </div>
            </article>
          ))}
        </div>
      )}
      {data && !displayed.length && section !== "holdings" && (
        <p className="empty">No matching indexed entries on this page.</p>
      )}
      <div className="history-pagination">
        <button
          className="load-more"
          disabled={!history.length}
          onClick={() => {
            setCursor(history.at(-1));
            setHistory(history.slice(0, -1));
          }}
        >
          Previous page
        </button>
        {cursor && (
          <button
            className="link"
            onClick={() => {
              setCursor(null);
              setHistory([]);
            }}
          >
            Back to live first page
          </button>
        )}
        <button
          className="load-more"
          disabled={!data?.next_cursor || live.refreshing}
          onClick={() => {
            setHistory([...history, cursor]);
            setCursor(data.next_cursor);
          }}
        >
          Next page
        </button>
      </div>
    </>
  );
}
