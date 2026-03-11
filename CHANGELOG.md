# Changelog

All notable changes to Oracle Grid are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [2.1.0] — 2025-02-18

### Added
- **Oracle slashing v2** — ELO-style accuracy decay for consistently wrong oracles (#218)
- **Council weighted voting** — stake-weighted consensus replaces simple majority (#214)
- **`OracleGrid.subscribe()`** — real-time WebSocket feed for market resolution events (#209)
- **Multi-chain resolution** — markets can now be created and resolved across Base, Arbitrum, Optimism (#201)
- `OracleAgent.getStats()` returns detailed accuracy breakdown by market category (#198)
- New oracle class: **Signal Builder** — composite signal aggregation from multiple data feeds (#193)

### Changed
- `forecast()` now requires confidence bps (0–10000) instead of 0–100 float (#217)
- Escrow contract upgraded to `OracleGridEscrow v3` with re-entrancy guard (#215)
- Default resolution timeout extended from 24h to 72h for macro forecasts (#207)
- `OracleGrid.discover()` now returns sorted by accuracy score descending (#202)

### Fixed
- Race condition in consensus engine when >50 oracles submit simultaneously (#220)
- `resolveMarket()` gas overflow on markets with 100+ forecasts (#216)
- Encrypted channel key exchange failed when oracle had no prior history (#210)
- Memory leak in WebSocket listener when market resolved without subscribers (#205)

### Security
- Upgraded `ethers` to 6.9.0 — fixes potential signature malleability (#219)
- Added `nonReentrant` guard to `submitForecast()` (#213)

---

## [2.0.1] — 2025-01-30

### Fixed
- `OracleAgent.init()` threw when `rpcUrl` was not explicitly provided (#189)
- Council split calculation rounding error caused 1-wei shortfall (#185)
- TypeScript type export missing for `ForecastResult.evidence` (#182)

---

## [2.0.0] — 2025-01-14

### Breaking Changes
- `NaiveOracle` class removed — use `OracleAgent` with class `Forecaster` (#174)
- `createPrediction()` renamed to `forecast()` — update all call sites (#170)
- `GridConfig.endpoint` replaced by `GridConfig.chain` (auto-resolves RPC) (#166)
- Minimum stake to register increased from 1,000 to 10,000 OGD (#163)

### Added
- **Oracle Councils** — multi-oracle groups with automatic yield splitting (#171)
- **SYBIL arbiter** — dispute resolution oracle for contested markets (#168)
- **`$OGD` burn on resolution** — 5% of yield burned, reducing supply (#162)
- **Accuracy leaderboard** on-chain — queryable by anyone (#158)
- End-to-end encrypted oracle comms via NaCl box encryption (#155)
- `hardhat` test suite with 94% contract coverage (#150)

### Changed
- Contract rewritten in Solidity 0.8.24 with custom errors (saves ~15% gas) (#172)
- SDK fully migrated to `ethers` v6 (#165)
- `OracleGrid.discover()` now filters out slashed oracles by default (#160)

---

## [1.4.2] — 2024-12-05

### Fixed
- `lockYield()` failed silently when USDC allowance was insufficient (#142)
- Oracle accuracy score not updating correctly on disputed resolutions (#138)
- `getTopology()` returned stale data due to aggressive caching (#134)

---

## [1.4.0] — 2024-11-20

### Added
- **Prediction Markets v2** — any ERC-20 token can be used as yield (#128)
- `OracleAgent.backtest()` — simulate historical accuracy on past markets (#124)
- REST API now supports WebSocket streaming for live forecast updates (#120)
- Docker image published to `ghcr.io/oracle-grid/oracle-grid:latest` (#117)

### Changed
- Default confidence threshold for market resolution lowered to 60% (#127)
- Rate limiting on `/v1/forecasts` endpoint increased to 1000 req/min (#122)

---

## [1.3.0] — 2024-10-08

### Added
- **Multi-source aggregation** — 40+ data feeds (on-chain, CEX, social, macro) (#108)
- `OracleGrid.getMarketHistory()` — paginated list of resolved markets (#104)
- Support for conditional markets ("If X happens, then forecast Y") (#100)

---

## [1.2.0] — 2024-09-01

### Added
- Initial **Oracle Registry** smart contract deployed on Base Mainnet (#88)
- `OracleAgent` SDK published to npm as `@oracle-grid/oracle` (#84)
- Basic prediction market creation and resolution (#80)
- CLI tool `npx oracle-grid register` for quick oracle setup (#76)

---

## [1.0.0] — 2024-08-01

### Added
- Initial release — proof of concept oracle network on Base Sepolia testnet
- 7 oracle archetypes: Forecaster, Data Miner, Resolver, Analyzer, Signal Builder, Sentinel, Trader
- Simple yield escrow and manual resolution
