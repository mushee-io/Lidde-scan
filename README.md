# LiddeScan
Independent VeryChain (4613) read-only explorer. Run `npm install` then `npm run dev`; production: `npm run build` and `npm start`. Configure VERY_RPC_URL and VERY_INDEXER_URL using trusted endpoints. Features: blocks, transactions, account lookup, ERC-20 directory/details, indexed holders and transfers, market directory, NFT collection discovery, upstream contract source/ABI inspection, developer API docs. Data availability depends on RPC and VeryScan API v2. CI builds on pushes and PRs. Historical pricing, real gainers, NFT item details, independent source verification, rate limiting, swaps and Lyde AI are pending. No wallet or keys required. Verify live connectivity and build before public launch.


## Native VERY holder index

The native holder total is calculated from every page exposed by VeryScan's native address index, counting unique positive-balance addresses (including contracts). It is a rolling indexed-balance scan, not an atomic block snapshot or a count of people. Accounts excluded by the upstream explorer cannot be counted. Neither all indexed addresses nor the first holder page is used as a substitute total.

`node scripts/scan-native-holders.mjs` runs a bounded-concurrency, rate-limited scan with per-range checkpoints under `work/native-index`. The ranges follow Blockscout's balance-descending/address-ascending keyset order and cover the entire key space. Resume a failed local scan using the same output directory within twelve hours. Use a new `HOLDER_OUTPUT_DIR` for a fresh scan. Rate-limit and transient upstream errors are retried; incomplete scans never produce a publishable total.

The **Native VERY holder index** GitHub workflow scans daily at 03:17 UTC or on manual dispatch. The scan job has read-only repository access; only the separate publishing job receives write access. Successful snapshots replace `native-holders.json` on the `data/native-holders` branch using a SHA lease. Failed scans preserve the previous snapshot. This branch is excluded from app builds and Vercel deployments.

`GET /api/native/summary` serves that public snapshot with a five-minute cache. The UI labels snapshots over 36 hours old as overdue and shows the last completed UTC timestamp. Holder rankings remain available independently. A bundled bootstrap snapshot is used if the remote snapshot is temporarily unavailable. It retains its original timestamps and becomes visibly overdue after 36 hours; it is never presented as a fresh scan. Without any valid snapshot, the API returns HTTP 503 and the UI displays “Preparing index”, never a zero or a partial count.

## LIDDE ENS (Phase VI)

Read-only .very search and verified reverse name integration; disabled by default. See [integration guide](docs/ens-integration.md). No wallet, payments or public deployment is enabled.
