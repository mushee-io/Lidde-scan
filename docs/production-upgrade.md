# Production upgrade review — 20 December 2026

## Implemented and verified

The existing layouts, typography, brand and CSS are retained. New controls use existing classes. The explorer now polls every five seconds while visible, pauses background tabs, reconnects on browser online/visibility events and backs off failed requests to sixty seconds. Requests time out rather than hanging. Previous successful values remain visible on failure with stale warnings. Manual refresh reads shared data and does not trigger an address scan.

Network overview requests use Vercel's shared Next Data Cache (four-second revalidation), CDN caching, and per-instance single-flight deduplication. The worker validates chain 4613 and walks the head's parent hashes, preserving a consistent twelve-block window. Immutable ancestors use a one-hour shared fetch cache; an in-memory 128-block cache prevents repeated ancestor reads on warm instances. Every response has a collection timestamp. Reorgs replace the whole displayed window, removing orphan transactions, and transaction hashes are deduplicated. This is a recent-activity display, not a persistent transaction archive; outages exceeding twelve blocks resume at the current canonical window rather than displaying all missed history. Confirmed means included in a canonical block, not irreversible finality.

A 60-lookups/minute limiter protects address, transaction and block lookup. With Upstash configured it uses atomic shared Redis counters, hashed client keys and 120-second expiry; without it the bounded per-instance fallback is only best effort. Configure the shared limiter before claiming globally enforced limits. Configured Redis outages fail closed with HTTP 503. Overview requests remain CDN cached and should also receive a Vercel Firewall rate rule if abusive traffic requires edge protection.

Holder totals continue using completed daily VeryScan snapshots. Polling now checks the shared summary every minute, with a manual refresh, original UTC timestamps and overdue/fallback indicators. No refresh rescans addresses. The production summary reported a complete snapshot from 19 December at 09:30 UTC during verification. Daily scans retain the prior successful snapshot on failure; existing tests cover all ranges, deduplication, malformed balances, recovery and stale detection. The count includes contracts and counts addresses, not people. It remains a rolling indexed snapshot, not a real-time or atomic block count.

## RPC and VeryScan findings

Live probes: `eth_chainId` returned `0x1205`; ordinary HTTP block, gas and balance requests work. `rpc_modules` exposes eth/net/rpc/txpool/web3. Both `debug_traceBlockByNumber` with prestateTracer/diffMode and `trace_replayBlockTransactions` with stateDiff return -32601. A WebSocket connection to wss://rpc.verylabs.io failed. No provider-advertised alternative WSS endpoint is configured, so the tested efficient polling fallback is used. Do not guess a private endpoint or expose credentials in browser JavaScript.

VeryScan /api/v2/transactions?filter=validated and /internal-transactions return indexed lists, and /addresses returns positive-balance rankings. They do not expose a complete block-bound balance-change feed or positive-holder total. Re-querying just external senders and recipients would miss contract-internal flows, creation/self-destruct changes and protocol/system balance changes. Even combining paginated internal transactions lacks a completeness watermark for all balance transitions and may lag RPC head. /stats total_addresses counts indexed participating addresses, including zero balances; it is not a holder total.

### Request from the VeryChain team

1. A supported WSS endpoint with `eth_subscribe(newHeads)`, reconnection rules and request quotas; HTTP remains necessary for catch-up.
2. A complete per-block balance-change/state-diff feed tied to block hash and parent hash, including internal calls, creates, self-destructs, gas fees, miner/validator rewards, withdrawals and any chain-specific system transitions. A trace API alone must document whether block-level reward/system changes are included.
3. `eth_getBalance(address, blockHash)` / EIP-1898 historical-state support, or documented archive depth, to independently verify changed balances and recover/reconcile reorgs.
4. A complete address/state export at a stated canonical block for bootstrap, a finality policy, and historical diffs/backfill depth. An indexed rolling positive-address list is not a proven atomic initial state.
5. Alternatively, a VeryScan endpoint delivering all those block-bound changes, a complete-through-block watermark, reorg corrections and a full positive-holder count at that block.

Until this exists, incremental holder accuracy cannot be verified. No transaction-only incremental counter is shipped or described as complete.

## Supply evidence and methodology

Official tokenomics and support policy establish a fixed issuance/cap of 10,000,000,000 VERY. The UI labels total supply as **reported**, and independently reconciled burn-adjusted on-chain total remains null. These separately named fields must not be conflated even though reported issuance and cap currently have the same numeric value.

Circulating supply, circulation percentage and non-circulating supply are null. No verified current address registry or execution-level exclusion methodology is supplied. Team/advisor vesting depends on recipient dates and listing lockup; unlocked treasury/marketing/liquidity allocations are not necessarily paid or circulating. The reported KYC/mining subtotal explicitly is not total circulation. Advertising burn policy is not proof of cumulative execution, and a conventional burn-address balance alone is not proof of a consensus supply reduction. No speculative exclusions are subtracted. Sources and review date are visible on homepage and native page.

Sources reviewed:
- https://www.verylabs.io/whitepaper/en/tokenomics/
- https://verylabs.zendesk.com/hc/en-us/articles/48222915526809-What-is-the-total-supply-of-VERY-Coin
- https://www.verylabs.io/whitepaper/en/vesting/
- https://www.verylabs.io/whitepaper/en/economy/

## Infrastructure and costs (planning estimates, USD before tax)

Nothing is provisioned or upgraded by this PR. Vercel Pro must be confirmed on the existing project. Current documentation lists 300s default / 800s standard max duration with Fluid compute, with a separate 1800s beta; these are request limits, not a permanent daemon. Existing complete holder scans run outside request handlers in GitHub Actions. Snapshots remain durable in the data branch; range checkpoints stay in temporary worker space, artifacts expire after seven days. Essential snapshots are never removed by cache cleanup.

Vercel's current Pro pricing is $20/team/month including one deploying seat and $20 usage credit; additional usage/seats vary. New Pro plan CDN allowances and billing model should be confirmed on the actual account. Pricing: https://vercel.com/pricing and https://vercel.com/docs/functions/limitations .

Assumptions: one region, 100,000 foreground page visits/month averaging two minutes (about 2.4 million polling requests), predominantly cached. Budget $20–$50/month for Vercel as a planning envelope, not a guaranteed quote; measure actual CDN/function bandwidth and duration. A warm, continuously accessed network cache makes roughly two RPC calls per four-second refresh plus one new block per ~12 seconds: approximately 1.5 million upstream calls/month before cold starts, retries and lookups. Confirm public-provider quotas; no paid RPC is purchased here. The short ancestor window avoids duplicating blockchain history.

Optional shared Upstash limiter: pay-as-you-go advertised $0.20/100K commands. At 100,000 lookups/month, about $0.20 commands; at 1 million lookups about $2, plus any applicable storage/plan charges. Polling overview requests do not each execute a Redis command. https://upstash.com/pricing/redis .

Neon is the requested future persistent store. **Approval required before provisioning.** Proposed minimal schema: account address + positive flag/latest balance at a canonical block; one chain cursor with source/watermark; a bounded reorg undo journal; reconciliation generations. At 150–200K addresses expect tens to hundreds of MB including indexes and bounded history, not full transaction history. Planning allowance $0–$20/month for Neon and $5–$15/month for a small durable worker, subject to region, selected plan, HA/backups and measured workload. These are unquoted budgets, not provider promises. A continuous worker is unnecessary until a complete change feed is available. A transaction-only counter would be cheaper but inaccurate.

## Validation and release status

17 automated tests pass, including 100 simultaneous simulated readers sharing one request, cache expiry, failure recovery, canonical gaps/forks, orphan replacement, deduplication and supply null semantics. A running production build accepted 20 simultaneous HTTP overview requests with one collection timestamp, served twelve linked blocks and returned the expected explicit null supply fields. The live head advanced from 0x65e176 to 0x65e178 with a newer collection timestamp during a timed HTTP check. Production builds pass. Windows Next build occasionally logs a libuv shutdown assertion after successful route generation; GitHub Linux build is the release gate.

Not verified: a complete incremental holder feed, private tracing, WSS, Neon persistence, distributed Redis behaviour in a provisioned service, actual Vercel Pro billing, browser outage injection, or blockchain-level current circulation. These are not marked complete. Existing independent snapshot reconciliation stays enabled; manual refresh is not reindexing. Request a private provider capability contract and approve Neon/worker setup before implementing the incremental stage.

This change is submitted as a PR for review, not automatically merged or promoted to production.
