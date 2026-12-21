<p align="center">
  <a href="https://www.lidde.xyz/">
    <img src="public/brand/lidde-fishbone.jpg" alt="LiddeScan logo" width="96" />
  </a>
</p>

<h1 align="center">LiddeScan</h1>

<p align="center">An independent, open-source blockchain explorer and analytics interface for VeryChain.</p>

<p align="center">
  <a href="https://www.lidde.xyz/">Live explorer</a> ·
  <a href="https://www.lidde.xyz/developers">Developer API</a> ·
  <a href="#getting-started">Run locally</a> ·
  <a href="https://github.com/mushee-io/Lidde-scan/issues">Report an issue</a>
</p>

<p align="center">
  <a href="https://github.com/mushee-io/Lidde-scan/actions/workflows/build.yml"><img src="https://github.com/mushee-io/Lidde-scan/actions/workflows/build.yml/badge.svg" alt="Build status" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/VeryChain-4613-2563eb" alt="VeryChain chain ID 4613" />
</p>

## About

LiddeScan is built by **Lidde Labs** to make public VeryChain data easier to discover, inspect and integrate into applications. It combines direct JSON-RPC reads with indexed data from VeryScan, presenting a search interface, recent network activity, account and transaction details, token discovery and read-only JSON APIs.

No wallet connection, private key, account registration or transaction signing is required to use the explorer. LiddeScan is an independent project; it is not the official VeryScan explorer.

## Features

| Area | What you can explore |
| --- | --- |
| Network overview | Latest block height, gas price, recent blocks and transactions. Foreground polling refreshes approximately every five seconds. |
| Universal search | Search by block height or hash, transaction hash, wallet address or token. |
| Account explorer | Block-pinned native balance, outgoing nonce, address type, copyable address, QR code, transaction history and scoped wallet analytics. |
| Transaction explorer | RPC receipt status, confirmations, block, timestamp, exact gas fee, gas used, raw input, event logs and indexed metadata when available. |
| Token explorer | Indexed ERC-20 directory, token metadata, supply, holder and transfer pages, with RPC metadata fallback. |
| Native VERY | Native-coin holder rankings, completed daily holder-count snapshots and supply-policy information. |
| Discovery | Indexed asset markets, NFT collections and published smart contract source/ABI with upstream verification status. |
| Developer API | Read-only JSON endpoints for integrations and analytics. |
| User interface | Responsive navigation, light and dark themes, loading states and data freshness indicators. |

## Network

| Property | Value |
| --- | --- |
| Network | VeryChain mainnet |
| Compatibility | EVM |
| Chain ID | `4613` (`0x1205`) |
| Native currency | VERY |
| Default JSON-RPC endpoint | `https://rpc.verylabs.io` |
| Default indexed API | `https://www.veryscan.io/api/v2` |
| Upstream explorer | [VeryScan](https://www.veryscan.io/) |
| Independent explorer | [LiddeScan](https://www.lidde.xyz/) |

## Getting started

### Prerequisites

- Node.js 22 (the version used in GitHub Actions).
- npm and Git.
- Network access to trusted VeryChain RPC and indexing endpoints.

### Install and run

```bash
git clone https://github.com/mushee-io/Lidde-scan.git
cd Lidde-scan
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The example environment uses public endpoints; no API key is needed for these defaults.

### Environment variables

Configure these server-side in `.env.local` or in your deployment environment.

| Variable | Description | Default |
| --- | --- | --- |
| `VERY_RPC_URL` | Trusted VeryChain JSON-RPC endpoint | `https://rpc.verylabs.io` |
| `VERY_INDEXER_URL` | Trusted VeryScan-compatible API v2 base URL | `https://www.veryscan.io/api/v2` |
| `UPSTASH_REDIS_REST_URL` | Optional shared rate-limiter URL | Unset |
| `UPSTASH_REDIS_REST_TOKEN` | Optional shared rate-limiter credential | Unset |

Set both Upstash values to enable shared lookup rate limiting. Without them, the bounded in-memory limiter is best effort and applies per server instance. Never commit credentials or expose server-side tokens through public environment variables.

### Tests and production build

```bash
node --test scripts/*.test.mjs
npm run build
npm start
```

The [Build workflow](.github/workflows/build.yml) runs automated tests and the production build. The tests cover account calculations and precision, input and cursor validation, canonical recent-block windows, cache behaviour, holder scans and unavailable supply values.

## Developer API

The API is read-only and returns JSON. See the [developer portal](https://www.lidde.xyz/developers).

| Endpoint | Description |
| --- | --- |
| `GET /api/explorer` | Recent canonical block window, height and gas price. |
| `GET /api/explorer?q=QUERY` | Look up a block, address or transaction. |
| `GET /api/account?address=ADDRESS` | Wallet overview and scoped metrics. |
| `GET /api/account?address=ADDRESS&section=transactions` | Indexed transaction history; use the returned `next_cursor` as the next `cursor`. |
| `GET /api/transaction?hash=HASH` | Transaction details and canonical receipt. |
| `GET /api/tokens?q=SYMBOL` | Search ERC-20 tokens. |
| `GET /api/tokens?address=CONTRACT` | Token metadata and available first-page holders/transfers. |
| `GET /api/native` | Native VERY holder rankings; pagination uses upstream `next_page_params`. |
| `GET /api/native/summary` | Latest completed native holder-count snapshot. |
| `GET /api/supply` | Reported issuance policy, source status and independently unavailable supply fields. |
| `GET /api/discover?mode=markets` | Indexed asset directory. |
| `GET /api/discover?mode=nfts` | Indexed NFT collections. |
| `GET /api/discover?mode=contract&q=ADDRESS` | Published contract source and ABI, where available. |

Other supported account sections: `token-transfers`, `internal-transactions`, `holdings` and `nfts`.

Example requests against a local instance:

```bash
curl http://localhost:3000/api/explorer
curl http://localhost:3000/api/native/summary
curl http://localhost:3000/api/supply
```

When integrating, respect HTTP 429 responses and retry instructions, handle 400/404 input or lookup errors and 503 upstream failures, and treat null values as unavailable rather than zero. These APIs are in preview and do not provide a guaranteed uptime or stable versioned contract.

## Data architecture

```text
Browser / developer client
         |
         v
Next.js pages and read-only API routes
         |
         +-- VeryChain JSON-RPC (blocks, balances, receipts)
         +-- VeryScan API v2 (tokens, indexed activity, NFTs)
         +-- Shared cache / optional Redis lookup limiter
         +-- Published native holder snapshots
```

- **Recent network activity:** a canonical window of up to 12 blocks is refreshed through cached HTTP RPC polling, not a permanent transaction archive. The parent-hash-linked window is replaced when reorganisations are detected.
- **Account and token activity:** direct RPC data and upstream indexed results have distinct provenance. Indexed internal transactions and lifetime analytics are limited by upstream coverage.
- **Supply:** the published issuance/cap policy reports 10 billion VERY. Independently reconciled burn-adjusted and circulating supply figures are currently unavailable; LiddeScan does not estimate them.
- **Native holder totals:** the index counts unique positive-balance addresses exposed by the upstream native address index, including contracts. Counts are not people and the rolling scan is not an atomic block snapshot.

### Native holder indexing

The [Native VERY holder index workflow](.github/workflows/native-holders.yml) runs daily at 03:17 UTC or on manual dispatch. It scans all exposed holder pages with bounded concurrency, retries and per-range checkpoints. Only completed snapshots are published to the `data/native-holders` branch; failed scans preserve the previous successful result.

For a local scan:

```bash
node scripts/scan-native-holders.mjs
```

Checkpoints and output default to `work/native-index`. Resume the same output directory within twelve hours after a failure; use a new `HOLDER_OUTPUT_DIR` for a fresh scan. The snapshot API uses a five-minute shared cache, reports original completion timestamps, and labels snapshots older than 36 hours as overdue. A dated bundled fallback may be used if the remote snapshot is unavailable. If neither snapshot is valid, the API returns HTTP 503 rather than a fabricated count.

The production snapshot branch is hard-coded in the snapshot API. If you fork LiddeScan and want to maintain your own independent holder index, update that source to your own published snapshot branch as part of deployment.

## Technology stack and project structure

- **Next.js 16** (App Router and server-side API routes)
- **React 19** and JavaScript
- **CSS** and QRCode
- **GitHub Actions** for continuous integration and scheduled indexing
- **Vercel** configuration for deployment

```text
app/
  api/           Read-only JSON endpoints
  components/    Shared UI and live refresh controls
  lib/           RPC, indexing, caching and account utilities
  data/          Bundled holder snapshot and supply methodology
  address/       Account explorer
  transaction/   Transaction explorer
  tokens/        Token explorer and native VERY analytics
  discover/      Asset, NFT and contract discovery
  developers/    Developer API documentation
docs/            Implementation notes and data methodology
public/brand/    Brand assets
scripts/         Automated tests and native holder indexing
.github/         CI and scheduled snapshot workflows
```

## Deployment

LiddeScan can be deployed as a Next.js application on Vercel or a compatible Node.js host.

1. Import or clone the repository.
2. Configure the server-side environment variables for your deployment.
3. Run the automated tests and production build before publishing.
4. Verify RPC chain ID, indexer connectivity, the holder summary and API responses.

The existing `vercel.json` excludes the `data/native-holders` branch from deployments. Keep snapshot publishing separate from application deployments. No additional paid infrastructure is required to run locally with the public endpoints.

For implementation details, see the [production upgrade review](docs/production-upgrade.md) and [wallet explorer report](docs/wallet-explorer.md).

## Known limitations

- Public RPC tracing and independently complete internal transaction history are not available.
- Recent activity is polling-based; it is not a full historical archive or a guarantee of irreversible finality.
- Holder totals depend on the completeness and freshness of the upstream rolling index.
- Historical pricing, verified market valuations, independently derived circulating supply and independent smart contract source verification are not currently supported.

## Contributing

Contributions, bug reports and improvements are welcome.

1. [Open an issue](https://github.com/mushee-io/Lidde-scan/issues) to discuss reproducible bugs or larger changes.
2. Fork the repository and create a feature branch.
3. Make focused changes, add tests where appropriate and update documentation.
4. Run `node --test scripts/*.test.mjs` and `npm run build`.
5. Open a pull request describing your changes and validation.

When reporting data issues, include a public transaction hash, block or address and the timestamp of the observed issue. Never include private keys, seed phrases or credentials.

## License

LiddeScan's source code is released under the [MIT License](LICENSE). Third-party dependencies, names, logos and assets remain subject to their respective licenses and rights.

## Community

- Website: [lidde.xyz](https://www.lidde.xyz/)
- X: [@Lidde_io](https://x.com/Lidde_io)
- Telegram: [liddechat](https://t.me/liddechat)

<p align="center"><strong>Built with 💙 by Lidde.</strong></p>
