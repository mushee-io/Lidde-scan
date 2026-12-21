"use client";
import { Copy, short } from "./UI";
import { localTokenLogo } from "../lib/token-logos.mjs";
import { addressOf, formatUnits } from "../lib/account.mjs";
export function VeryIcon() {
  return (
    <img
      className="currency-icon"
      src="/brand/very.webp"
      alt="VERY"
      width="24"
      height="24"
    />
  );
}
export function WalletLink({ value, full = false }) {
  const a = addressOf(value);
  return a ? (
    <span className="address-inline">
      <a
        className="link mono"
        href={"/address?address=" + encodeURIComponent(a)}
        title={a}
      >
        {full ? a : short(a)}
      </a>
      <Copy value={a} />
    </span>
  ) : (
    <span>Contract creation</span>
  );
}
export function TxLink({ hash }) {
  return hash ? (
    <a className="link mono" href={"/transaction?hash=" + hash} title={hash}>
      {short(hash)}
    </a>
  ) : (
    "Not available"
  );
}
export function BlockLink({ number }) {
  return number != null ? (
    <a className="link mono" href={"/?q=" + BigInt(number).toString()}>
      {BigInt(number).toLocaleString("en-US")}
    </a>
  ) : (
    "Pending"
  );
}
export function ExactAmount({
  value,
  decimals = 18,
  symbol = "VERY",
  native = false,
}) {
  const text = formatUnits(value, decimals);
  return (
    <span className="exact-amount" title={text + " " + symbol}>
      {native && <VeryIcon />}
      <span>
        {text}
        {text !== "Not available" ? " " + symbol : ""}
      </span>
    </span>
  );
}
export function UtcTime({ value }) {
  if (!value || !Number.isFinite(Date.parse(value)))
    return <span>Not available</span>;
  return (
    <time dateTime={value}>
      {new Date(value)
        .toISOString()
        .replace("T", " ")
        .replace(/\.\d+Z$/, " UTC")}
    </time>
  );
}
export function Age({ value }) {
  const ms = Date.now() - Date.parse(value);
  if (!Number.isFinite(ms)) return "Not available";
  const s = Math.max(0, Math.floor(ms / 1000));
  return (
    <span title={value}>
      {s < 60
        ? s + "s"
        : s < 3600
          ? Math.floor(s / 60) + "m"
          : s < 86400
            ? Math.floor(s / 3600) + "h"
            : Math.floor(s / 86400) + "d"}{" "}
      ago
    </span>
  );
}
export function TxStatus({ value }) {
  return (
    <span
      className={
        "status " +
        (value === "success"
          ? "success"
          : value === "failed"
            ? "failed"
            : "pending")
      }
    >
      {value === "success"
        ? "Success"
        : value === "failed"
          ? "Failed"
          : value === "pending"
            ? "Pending"
            : "Unknown"}
    </span>
  );
}
export function Direction({ value }) {
  return value ? (
    <span className={"direction " + value.toLowerCase()}>{value}</span>
  ) : (
    "—"
  );
}
export function ItemLogo({ token }) {
  const local = localTokenLogo(token);
  const url = local || token?.icon_url;
  return local || (typeof url === "string" && url.startsWith("https://")) ? (
    <img
      className="holding-logo"
      src={url}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={(e) => (e.currentTarget.hidden = true)}
    />
  ) : (
    <span className="tokenicon">
      {(token?.symbol || token?.name || "?").slice(0, 2)}
    </span>
  );
}
