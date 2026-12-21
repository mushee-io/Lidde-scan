# Production reliability upgrade

## Changes
- Server-render the shared cached canonical network snapshot into the homepage; client starts with that snapshot and keeps its five-second polling. Cold starts wait at most 1.5 seconds before showing honest unavailable values; background cache warming continues.
- Retain last successful process snapshot on refresh failure, with its original timestamp, connected=false and stale=true. Next shared data cache retains successful snapshots across server instances; process memory is an additional warm-instance fallback, not durable storage. A cold cache during a full outage cannot invent statistics.
- Configurable ordered RPC pool: VERY_RPC_URL primary, comma-separated VERY_RPC_FALLBACK_URLS operator-authorised alternatives. Each endpoint must return chain 4613 before serving requests, rechecked every minute. Four-second request timeout; exponential circuit cooldown from one to sixty seconds; primary retried automatically after cooldown. Health checks are demand-driven, without background jobs.
- Official https://www.verylabs.io/whitepaper/en/developers/ and https://wp.verylabs.io/verychain/network-specifications list only https://rpc.verylabs.io. No independent alternative is enabled by default; third-party listings do not establish independence or authorisation.
- Supply code and requests deferred until its section approaches the viewport. Existing Geist font swap/subset, supplied logos, themes, shared caching, request coalescing, hidden-tab polling pause and daily holder indexing preserved. No database or additional services provisioned.

## Verification
29 automated tests pass, including simulated endpoint failure, wrong-chain rejection, fallback, primary recovery and timestamp-preserving stale-cache recovery. Production build passes. Live local production API returned chain head 0x660026; server HTML contained formatted head without client fetching. Existing wallet/history/token/supply calculation tests remain passing.

Lighthouse 13 single-run measurements (Chrome headless, mobile simulated throttling and desktop preset):

| Metric | Mobile before | Mobile after | Desktop before | Desktop after |
|---|---:|---:|---:|---:|
| Performance | 96 | 99 | 100 | 100 |
| FCP / LCP ms | 1168 | 756 | 254 | 216 |
| Total blocking ms | 229 | 115 | 0 | 0 |
| CLS | .00158 | 0 | .00024 | 0 |

Before is public production; after is local production build, so these are diagnostic measurements, not a controlled estimate of hosted speed gains. Concurrent audit runs and RPC timings add noise. Zero measured homepage CLS does not prove every wallet/webview has no overflow. Real-device VeryChat verification remains a manual release check. Audit JSON retained locally under ignored work/.

## Operational limits
No new paid infrastructure, history copies, database writes or holder scans. Default official endpoint is a single point of upstream failure; cached data is explicitly stale by age/disconnection. Serverless cold starts without a surviving shared snapshot show unavailable values. Failover endpoints require operator authorisation/configuration; chain-ID matching alone is not proof of provider trust. No production merge or deployment is authorised by this PR.
