"use client";
import { useHolderSummary } from "./NativeHolderTotal";
import { useState } from "react";
import { BrandMark, Glyph } from "./Header";
import EnsIdentity from "./EnsIdentity";
export const short = (x) =>
  typeof x === "string" && x.length > 22
    ? x.slice(0, 10) + "…" + x.slice(-6)
    : x || "—";
export const num = (x) => {
  try {
    return x == null ? "—" : BigInt(x).toLocaleString("en-US");
  } catch {
    return "—";
  }
};
export const units = (x, d = 18) => {
  try {
    if (x == null || d == null || Number(d) < 0 || Number(d) > 255) return "—";
    const n = BigInt(x),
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
export const address = (t) =>
  t?.address_hash ||
  t?.hash ||
  (typeof t?.address === "string" ? t.address : null);
export const timestamp = (x) => {
  try {
    return new Date(Number(BigInt(x)) * 1000).toLocaleString("en-GB", {
      year: "numeric",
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
export function Copy({ value, label = "Copy address" }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="copy-button"
      aria-label={done ? "Copied" : label}
      title={done ? "Copied" : label}
      disabled={!value}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
        } catch {
          setDone(false);
        }
      }}
    >
      <Glyph name={done ? "check" : "copy"} size={16} />
      <span className="sr-only" role="status">
        {done ? "Copied to clipboard" : ""}
      </span>
    </button>
  );
}
export function Footer() {
  return (
    <footer>
      <a className="footer-brand" href="/">
        <BrandMark />
        lidde<span> / EXPLORER</span>
      </a>
      <span>Designed by the Lidde team.</span>
      <div>
        <a href="/developers">
          Developer API <Glyph name="arrow" size={13} />
        </a>
        <span>VeryChain · 4613</span>
      </div>
    </footer>
  );
}
export function Skeleton({ rows = 3 }) {
  return (
    <div className="skeleton-group" role="status" aria-label="Loading data">
      {Array.from({ length: rows }, (_, i) => (
        <div className="skeleton" key={i} />
      ))}
      <span className="sr-only">Loading data</span>
    </div>
  );
}
export function TokenIcon({ token }) {
  return (
    <span className="tokenicon" aria-hidden="true">
      {(token.symbol || token.name || "?").slice(0, 2).toUpperCase()}
    </span>
  );
}
export function NativeAssetCard() {
  const { summary } = useHolderSummary();
  return (
    <a className="native-asset-card" href="/tokens/native">
      <span className="native-emblem" aria-hidden="true">
        V
      </span>
      <span className="native-asset-title">
        <b>VERY</b>
        <small>
          VeryChain native coin
          {summary
            ? " · " +
              summary.total_holders.toLocaleString("en-US") +
              " indexed holders"
            : ""}
        </small>
      </span>
      <span className="native-asset-description">
        Network fees &amp; native transfers
      </span>
      <span className="link">
        View holders <Glyph name="arrow" size={17} />
      </span>
    </a>
  );
}
export function AssetRows({ items }) {
  return (
    <div className="asset-rows">
      <div className="asset-row-labels">
        <span>Asset</span>
        <span>Contract address</span>
        <span>Total supply</span>
        <span>Holders</span>
        <span />
      </div>
      {items.map((t, i) => {
        const a = address(t);
        return (
          <a
            className="asset-row"
            key={a || i}
            href={a ? "/tokens?address=" + encodeURIComponent(a) : "/tokens"}
          >
            <span className="asset">
              <TokenIcon token={t} />
              <span>
                <b>{t.name || "Unnamed token"}</b>
                <small>{t.symbol || t.type || "Token"}</small>
              </span>
            </span>
            <span className="mono">{short(a)}</span>
            <span>{units(t.total_supply, t.decimals)}</span>
            <span>{num(t.holders_count ?? t.holders)}</span>
            <Glyph name="arrow" size={18} />
          </a>
        );
      })}
      {!items.length && (
        <div className="empty-state">
          <Glyph name="search" size={28} />
          <h3>No assets found</h3>
          <p>Try a token name, symbol or contract address.</p>
        </div>
      )}
    </div>
  );
}
export function Search({ value, onChange, onSubmit, busy, assets = [] }) {
  const [open, setOpen] = useState(false),
    [selected, setSelected] = useState(-1);
  const matches =
    value.trim().length > 1 && !/\.very$/i.test(value.trim()) && !/^0x/i.test(value)
      ? [
          { name: "VeryChain native coin", symbol: "VERY", native: true },
          ...assets,
        ]
          .filter((t) =>
            (t.name + " " + t.symbol)
              .toLowerCase()
              .includes(value.toLowerCase()),
          )
          .slice(0, 5)
      : [];
  const visible = open && matches.length > 0;
  function choose(t) {
    location.href = t.native
      ? "/tokens/native"
      : "/tokens?address=" + encodeURIComponent(address(t));
  }
  return (
    <div className="search-wrap">
      <form
        className="searchbox"
        onSubmit={(e) => {
          setOpen(false);
          onSubmit(e);
        }}
      >
        <Glyph name="search" size={23} />
        <input
          aria-label="Search VeryChain"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={!!visible}
          aria-controls="search-options"
          aria-activedescendant={
            visible && selected >= 0 ? "suggestion-" + selected : undefined
          }
          placeholder="Search by .very name, token, address, transaction or block"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setSelected(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            if (visible && ["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              setSelected(
                (s) =>
                  (s +
                    (e.key === "ArrowDown" ? 1 : matches.length - 1) +
                    matches.length) %
                  matches.length,
              );
            }
            if (visible && e.key === "Enter" && selected >= 0) {
              e.preventDefault();
              choose(matches[selected]);
            }
          }}
        />
        <kbd className="search-hint">↵</kbd>
        <button disabled={busy} aria-label="Submit search">
          {busy ? "Searching…" : "Search"}
          <Glyph name="arrow" size={17} />
        </button>
      </form>
      {visible && (
        <div className="suggestions" id="search-options" role="listbox">
          {matches.map((t, i) => (
            <button
              key={address(t) || i}
              role="option"
              id={"suggestion-" + i}
              aria-selected={i === selected}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(t)}
            >
              <TokenIcon token={t} />
              <span>
                {t.name}
                <small>{t.symbol}</small>
              </span>
              <Glyph name="arrow" size={16} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function Detail({ detail }) {
  const kind = detail.kind;
  if (kind === "Domain") return <EnsIdentity query={detail.name} domain />;
  const labels = {
    address: "Address",
    hash: kind === "Block" ? "Block hash" : "Transaction hash",
    number: "Block height",
    blockHash: "Block hash",
    parentHash: "Parent hash",
    blockNumber: "Block",
    from: "From",
    to: "To",
    value: "Value",
    balance: "Balance",
    nonce: kind === "Address" ? "Transactions sent" : "Nonce",
    timestamp: "Timestamp",
    gas: "Gas limit",
    gasLimit: "Gas limit",
    gasLimit: "Gas limit",
    gasUsed: "Gas used",
    gasPrice: "Gas price",
    baseFeePerGas: "Base fee",
    miner: "Validator / miner",
    size: "Block size",
    transactionIndex: "Position in block",
    contract: "Smart contract",
    status: "Status",
    transactions: "Transactions",
  };
  const keys =
    kind === "Address"
      ? ["address", "balance", "nonce", "contract"]
      : kind === "Transaction"
        ? [
            "hash",
            "status",
            "blockNumber",
            "from",
            "to",
            "value",
            "gas",
            "gasPrice",
            "nonce",
            "transactionIndex",
          ]
        : [
            "number",
            "hash",
            "timestamp",
            "transactions",
            "miner",
            "gasUsed",
            "gasLimit",
            "baseFeePerGas",
            "size",
            "parentHash",
          ];
  function format(k, v) {
    if (k === "status")
      return (
        <span
          className={
            "status " +
            (v === "0x1" ? "success" : v === "0x0" ? "failed" : "pending")
          }
        >
          {v === "0x1" ? "Successful" : v === "0x0" ? "Failed" : "Pending"}
        </span>
      );
    if (v == null) return k === "to" ? "Contract creation" : "—";
    if (["balance", "value"].includes(k)) return units(v) + " VERY";
    if (["gasPrice", "baseFeePerGas"].includes(k)) return units(v, 9) + " Gwei";
    if (k === "timestamp") return timestamp(v);
    if (Array.isArray(v)) return num(v.length);
    if (typeof v === "boolean") return v ? "Yes" : "No";
    if (
      [
        "nonce",
        "number",
        "blockNumber",
        "gas",
        "gasUsed",
        "gasLimit",
        "size",
        "transactionIndex",
      ].includes(k)
    )
      return num(v);
    if (/^0x[0-9a-f]{40,64}$/i.test(String(v)))
      return (
        <span className="detail-address">
          <a className="mono" href={"/?q=" + encodeURIComponent(v)}>
            {v}
          </a>
          <Copy value={v} />
        </span>
      );
    return String(v);
  }
  return (
    <>
    <div className="detail-card">
      <div className="panelhead">
        <div>
          <span className="eyebrow">VERYCHAIN MAINNET</span>
          <h2>
            {kind === "Address" ? "Account overview" : kind + " overview"}
          </h2>
        </div>
        <Glyph
          name={
            kind === "Block"
              ? "block"
              : kind === "Address"
                ? "wallet"
                : "activity"
          }
          size={26}
        />
      </div>
      <dl>
        {keys
          .filter((k) => k === "status" || k in detail)
          .map((k) => (
            <div key={k}>
              <dt>{labels[k]}</dt>
              <dd>{format(k, detail[k])}</dd>
            </div>
          ))}
      </dl>
      {detail.contract && detail.address && (
        <div className="docbody">
          <a className="link" href={"/tokens?address=" + detail.address}>
            Explore token details <Glyph name="arrow" size={16} />
          </a>
        </div>
      )}
    </div>
    {kind === "Address" && <EnsIdentity key={detail.address} query={detail.address} />}
    </>
  );
}
