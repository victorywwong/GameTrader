# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Blind Chart Trader is a React Native + Expo mobile app where players plan trades on hidden future charts, reveal bars, and score P/L. The game uses TradingView Lightweight Charts (via WebView) for charting and deterministic simulation logic to compute trade outcomes.

## Monorepo Structure

This is a pnpm workspace managed by Turbo, organized as:

- **`apps/mobile/`** — React Native + Expo app (TypeScript, expo-router, Zustand state, WebView charts)
- **`services/api/`** — Node/Express backend serving round creation, planning, and simulation endpoints
- **`packages/types/`** — Shared Zod schemas and types for API contracts and data models
- **`packages/sim-engine/`** — Core simulation logic: bar aggregation (multi-timeframe) and deterministic fill/exit computation

## Common Development Commands

```bash
# Install all dependencies (run once or after package.json changes)
make setup

# Run API server on :4000 (must build types & sim-engine first)
make dev-api

# Run mobile app in separate terminal (Expo dev server)
make dev-mobile

# Run both API and mobile in parallel via Turbo
make dev

# Build all packages (respects dependency graph)
make build

# Run tests (currently stubs only)
make test

# Lint all workspaces
make lint

# Format all workspaces
make fmt
```

For targeted workspace operations:
```bash
# Build a single package
pnpm --filter @gametrader/types build
pnpm --filter @gametrader/sim-engine build

# Run API dev mode
pnpm --filter @gametrader/api dev

# Run mobile app
pnpm --filter @gametrader/mobile dev
```

## Architecture & Key Concepts

### Data Flow

1. **Round Creation** (`POST /round/new`):
   - Backend randomizes symbol & timeframe from catalog
   - Generates synthetic lookback OHLC bars (dev mode; prod will use yfinance/CCXT)
   - Returns `round_id`, `seed`, and `ohlcv_pre` (context bars shown to user)

2. **Plan Submission** (`POST /round/plan`):
   - User inputs: side (long/short), entry type (limit/market_next_open), entry_price, stop_price, take_profit (optional), size, expiry_bars
   - Server validates and stores plan, returns `plan_id`

3. **Play/Simulation** (`POST /round/play`):
   - Backend generates synthetic forward bars (dev mode)
   - Simulation engine (`packages/sim-engine`) processes bar-by-bar:
     - Entry fill logic (limit vs market_next_open, gap handling)
     - Exit detection (SL/TP/expiry) with deterministic intrabar priority rules
     - P/L computation: `(exit_price - entry_fill) × signed_size`
   - Returns `revealed_bars` and `execution` (entry_fill, exit_price, exit_reason, bars_elapsed, pl, rr)

### Simulation Rules (§4 in PRD)

- **Base Timeframe**: All logic runs on a canonical base timeframe (e.g., 1m for crypto); other TFs are aggregated views
- **Multi-Timeframe Switching**: Aggregation must not leak future data — only show completed aggregate bars up to reveal cursor
- **Deterministic Fills**:
  - Limit entry: first bar where price touches level after reveal
  - Market entry: fills at next bar open
  - Gap through: conservative fill at first tradable price
  - Both SL & TP hit in same bar: closest level to bar open hits first
- **Expiry**: Trade auto-exits at bar close when expiry counter (bars) reaches zero

### Key Files

- **`packages/types/src/index.ts`** — Zod schemas for API request/response bodies (`RoundNewBody`, `PlanBody`, `PlayBody`, etc.)
- **`packages/sim-engine/src/index.ts`** — `simulate(base, startIndex, plan)` function and `aggregate(base, ratio)` for MTF
- **`services/api/src/index.ts`** — Express routes: `/round/new`, `/round/plan`, `/round/play`, `/round/:id`, `/symbols/catalog`
- **`services/api/src/catalog.ts`** — Symbol lists per asset class (equities, indices, forex, crypto)
- **`apps/mobile/src/api/client.ts`** — Frontend API client; adjusts BASE_URL for Android emulator (`10.0.2.2`) vs iOS/web (`localhost`)
- **`apps/mobile/src/state/store.ts`** — Zustand store for round state (currently minimal; expand as needed)

## Environment & Configuration

- **API env**: Copy `services/api/.env.example` to `services/api/.env` for any API keys (yfinance/CCXT integration pending)
- **Mobile networking**: Android emulator uses `10.0.2.2` to reach host machine; iOS/web use `localhost:4000`. For real devices, set up LAN tunnel or adjust `BASE_URL` in `apps/mobile/src/api/client.ts`

## Testing & Validation (§12–13 in PRD)

Current stubs; planned coverage:
- Unit: aggregation correctness, fill/hit logic, expiry, P/L math
- Property tests: no future leakage on TF switches
- Integration: end-to-end with mock OHLC feeds
- Golden cases: JSON fixtures for edge scenarios (gaps, wicks, tight stops)
- Acceptance criteria: deterministic replay (same seed → same outcome), correct SL/TP/expiry exits

## Important Constraints

- **No Time Travel**: Only send bars up to reveal cursor; future bars must remain hidden during chart display and MTF switching
- **Deterministic Outcomes**: Given a fixed seed + plan, outcome must be identical across devices/users
- **Gap Handling**: Conservative fills (worst-case) when price gaps through levels
- **Workspace Dependencies**: `api` depends on `sim-engine` and `types`; `sim-engine` depends on `types`. Must build in topological order (`types` → `sim-engine` → `api`)

## Repository Guidelines (from AGENTS.md)

- **Coding Style**:
  - TypeScript: 2-space indent, Prettier + ESLint, kebab-case filenames, PascalCase for React components
  - Avoid implicit magic; prefer explicit types
- **Commits**: Use Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`)
- **Security**: Never commit secrets; use `.env.example` and `.env.local`
- **Make Preference**: Use Make tasks for consistency; update docs when adding new scripts
