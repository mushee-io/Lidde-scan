"use client";
import { useEffect, useState } from "react";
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
  TxStatus,
} from "../components/AccountUi";
export default function TransactionPage() {
  const [hash, setHash] = useState(null);
  useEffect(
    () => setHash(new URLSearchParams(location.search).get("hash") || ""),
    [],
  );
  return hash === null ? (
    <>
      <Header />
      <main id="content">
        <Skeleton />
      </main>
    </>
  ) : /^0x[\da-f]{64}$/i.test(hash) ? (
    <Transaction key={hash} hash={hash} />
  ) : (
    <>
      <Header />
      <main id="content">
        <p className="error">Enter a valid transaction hash.</p>
        <a href="/" className="link">
          Search explorer
        </a>
      </main>
    </>
  );
}
function Transaction({ hash }) {
  const live = useLiveResource("/api/transaction?hash=" + hash, 15000),
    d = live.data;
  const fields = d
    ? [
        ["Status", <TxStatus value={d.status} />],
        ["Block", <BlockLink number={d.block_number} />],
        ["Block confirmations", d.confirmations ?? "Pending"],
        ["Timestamp (UTC)", <UtcTime value={d.timestamp} />],
        ["Age", <Age value={d.timestamp} />],
        ["Sender", <WalletLink value={d.from} full />],
        ["Recipient", <WalletLink value={d.to} full />],
        ...(d.created_contract
          ? [
              [
                "Created contract",
                <WalletLink value={d.created_contract} full />,
              ],
            ]
          : []),
        [
          "Transferred value",
          <>
            <ExactAmount native value={d.value} />
            {d.status === "failed" && (
              <p className="token-detail-note">
                Attempted value; the failed execution did not transfer this
                amount.
              </p>
            )}
          </>,
        ],
        ["Actual transaction fee", <ExactAmount value={d.fee} />],
        [
          "Gas price",
          <ExactAmount value={d.gas_price} decimals={9} symbol="Gwei" />,
        ],
        [
          "Effective gas price",
          <ExactAmount
            value={d.effective_gas_price}
            decimals={9}
            symbol="Gwei"
          />,
        ],
        ["Gas limit", d.gas_limit],
        ["Gas used", d.gas_used],
        ["Nonce", d.nonce],
        ["Transaction type", d.type],
        [
          "Indexed interaction type",
          d.transaction_types?.join(", ") || "Not available",
        ],
        ["Indexed method", d.method || "Not available"],
      ]
    : [];
  return (
    <>
      <Header />
      <main id="content">
        <section className="hero">
          <a href="/" className="link">
            ← Explorer overview
          </a>
          <h1>Transaction details</h1>
          <div className="wallet-address mono">
            {hash}
            <Copy value={hash} label="Copy transaction hash" />
          </div>
        </section>
        <RefreshStatus {...live} />
        {!d && live.refreshing && <Skeleton rows={4} />}{" "}
        {d && (
          <>
            <section className="detail-card">
              <dl>
                {fields.map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value ?? "Not available"}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <p className="token-detail-note">
              Fee = gas used × effective gas price, using precise integer
              arithmetic from the canonical RPC receipt. Block inclusion and
              confirmation count do not guarantee irreversible finality. Pending
              and reorganised transactions are rechecked.
            </p>
            {d.revert_reason && (
              <p className="error">Indexed revert reason: {d.revert_reason}</p>
            )}
            <section className="data-section">
              <h2>Contract input</h2>
              <p className="token-detail-note">
                Decoded metadata is supplied by VeryScan where supported. The
                raw input comes from VeryChain RPC.
              </p>
              {d.decoded_input ? (
                <div className="panel docbody">
                  <h3>
                    {d.decoded_input.method_call ||
                      d.decoded_input.method_id ||
                      "Decoded input"}
                  </h3>
                  <dl>
                    {d.decoded_input.parameters?.map((p, i) => (
                      <div key={i}>
                        <dt>
                          {p.name || "Parameter " + (i + 1)} · {p.type}
                        </dt>
                        <dd>
                          {typeof p.value === "object"
                            ? JSON.stringify(p.value)
                            : String(p.value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : (
                <p>No supported decoded input is available.</p>
              )}
              <details>
                <summary className="link">View raw input</summary>
                <pre className="codepanel">{d.input || "0x"}</pre>
              </details>
            </section>
            <section className="data-section">
              <h2>Token transfer events</h2>
              {d.token_transfers === null ? (
                <p>
                  Token transfers are not available from the indexer. This does
                  not prove the transaction has no token events.
                </p>
              ) : d.token_transfers.length ? (
                <>
                  <div className="rowtable scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Token</th>
                          <th>From</th>
                          <th>To</th>
                          <th>Amount / item</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.token_transfers.map((t, i) => (
                          <tr key={t.log_index ?? i}>
                            <td>
                              <a
                                className="link"
                                href={
                                  "/tokens?address=" + t.token?.address_hash
                                }
                              >
                                {t.token?.name || t.token?.symbol || "Token"}
                              </a>
                            </td>
                            <td>
                              <WalletLink value={t.from} />
                            </td>
                            <td>
                              <WalletLink value={t.to} />
                            </td>
                            <td>
                              {t.token?.type === "ERC-20" ? (
                                <ExactAmount
                                  value={t.total?.value}
                                  decimals={t.token?.decimals ?? null}
                                  symbol={t.token?.symbol || "tokens"}
                                />
                              ) : (
                                <span>
                                  Token ID{" "}
                                  {t.total?.token_id ?? "Not available"} ·{" "}
                                  {t.total?.value ?? "1"} item(s)
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {d.token_transfers_overflow && (
                    <p className="token-detail-note">
                      This embedded transfer list is truncated by the indexer.
                      Inspect the RPC event logs for the full receipt.
                    </p>
                  )}
                </>
              ) : (
                <p>No token transfer events returned by the indexer.</p>
              )}
            </section>
            <section className="data-section">
              <h2>Receipt event logs</h2>
              {d.logs === null ? (
                <p>No receipt is available yet.</p>
              ) : d.logs.length ? (
                d.logs.map((log, i) => (
                  <article className="panel" key={log.logIndex ?? i}>
                    <div className="panelhead">
                      <h3>
                        Log {log.logIndex ? BigInt(log.logIndex).toString() : i}
                      </h3>
                      <WalletLink value={log.address} />
                    </div>
                    <dl>
                      <div>
                        <dt>Topics</dt>
                        <dd>
                          {log.topics.map((topic, n) => (
                            <div className="mono wrap" key={n}>
                              {n}: {topic}
                            </div>
                          ))}
                        </dd>
                      </div>
                      <div>
                        <dt>Data</dt>
                        <dd className="mono wrap">{log.data}</dd>
                      </div>
                    </dl>
                  </article>
                ))
              ) : (
                <p>This receipt has no event logs.</p>
              )}
            </section>
          </>
        )}
        <Footer />
      </main>
    </>
  );
}
