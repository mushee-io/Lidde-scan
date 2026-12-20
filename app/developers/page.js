import Header from "../components/Header";
import { Footer } from "../components/UI";
export const metadata = { title: "Developer API | LiddeScan" };
const endpoints = [
  [
    "GET /api/account?address=ADDRESS",
    "RPC-pinned account overview with explicitly scoped indexed metrics.",
  ],
  [
    "GET /api/account?address=ADDRESS&section=transactions",
    "Indexed account transactions. Follow next_cursor using cursor. Other sections: token-transfers, internal-transactions, holdings, nfts.",
  ],
  [
    "GET /api/transaction?hash=HASH",
    "Canonical receipt, exact actual fee, UTC timestamp, confirmations and available indexed metadata.",
  ],
  [
    "GET /api/native/summary",
    "Latest complete positive-balance holder scan, timestamps and freshness. HTTP 503 until the initial scan is published.",
  ],
  [
    "GET /api/native",
    "Native VERY holder rankings. Follow next_page_params for additional accounts. The dated holder total is served separately by /api/native/summary.",
  ],
  ["GET /api/explorer", "Recent blocks, latest height and gas price."],
  [
    "GET /api/explorer?q=BLOCK_OR_ADDRESS_OR_HASH",
    "Look up a block, account or transaction.",
  ],
  ["GET /api/tokens?q=SYMBOL", "Search indexed tokens."],
  [
    "GET /api/tokens?address=CONTRACT",
    "Token metadata, first-page holders and transfers.",
  ],
  ["GET /api/discover?mode=markets", "Indexed asset directory."],
  ["GET /api/discover?mode=nfts", "Indexed NFT collections."],
  [
    "GET /api/discover?mode=contract&q=ADDRESS",
    "Published source, ABI and upstream verification status.",
  ],
];
export default function Developers() {
  return (
    <>
      <Header active="API" />
      <main id="content">
        <section className="hero">
          <span className="eyebrow">BUILD ON VERYCHAIN</span>
          <h1>Developer API</h1>
          <p>Read-only JSON endpoints for applications and analytics.</p>
        </section>
        <section className="panel">
          <div className="panelhead">
            <h2>Network configuration</h2>
          </div>
          <dl>
            {[
              ["Chain ID", "4613 (0x1205)"],
              ["Native coin", "VERY"],
              ["RPC", "https://rpc.verylabs.io"],
              ["Explorer", "https://www.veryscan.io"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="panel">
          <div className="panelhead">
            <h2>API endpoints</h2>
            <span className="badgeplain">Preview · v0.1</span>
          </div>
          <div className="docbody">
            {endpoints.map(([path, desc]) => (
              <div key={path}>
                <h3>{desc}</h3>
                <pre className="codepanel">{path}</pre>
              </div>
            ))}
            <p>
              Responses use JSON. HTTP 400 means invalid input, 404 means no
              matching lookup, and 503 means upstream data could not be
              retrieved. Null values are unknown, not zero. The API is a preview
              with no uptime guarantee or published rate limits; avoid
              high-frequency requests. Indexed data is supplied by VeryScan.
            </p>
          </div>
        </section>
        <Footer />
      </main>
    </>
  );
}
