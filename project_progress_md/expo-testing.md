# Expo Testing Checklist

A lightweight runbook for spinning up the Blind Chart Trader mobile client with Expo plus the local API.

## Prerequisites
- [ ] Node.js 20+, pnpm 9+, and Expo CLI are installed (`npm i -g expo-cli` if missing).
- [ ] iOS Simulator / Android Emulator / Expo Go app on device is available for previewing.
- [ ] `make setup` has been run at least once to install all workspace dependencies.

## Backend Setup
- [ ] Copy API env secrets: `cp services/api/.env.example services/api/.env` and fill any required keys.
- [ ] Start the API in a dedicated terminal with `make dev-api` (includes building shared packages first).
- [ ] Confirm the API is healthy via `curl http://localhost:4000/healthz` (should return `{ ok: true }`).

## Mobile App (Expo)
- [ ] In a separate terminal, run `make dev-mobile` from the repo root. This launches the Expo dev server targeting the `apps/mobile` workspace.
- [ ] Wait for Expo to finish bundling and present the QR code / tunnel URL.
- [ ] Choose a target:
  - iOS Simulator: press `i` in the Expo CLI.
  - Android Emulator: press `a` (ensure an emulator is already running) or open via Android Studio.
  - Physical device: scan the QR code with the Expo Go app (ensure device and dev machine share the same network or use Expo tunnel mode).

## Networking Notes
- Android emulator traffic automatically points to `http://10.0.2.2:4000`; iOS simulator/web uses `http://localhost:4000`. Real devices may require updating `BASE_URL` in `apps/mobile/src/api/client.ts` or enabling Expo tunnel.
- If you change the API port, update the constants in the same client file before rebuilding the bundle.

## Smoke Test Flow
- [ ] Tap "New Round" to request a fresh synthetic seed from the API.
- [ ] Adjust the plan inputs or use the on-chart pickers to set entry/stop/TP.
- [ ] Press "Reveal" and verify the chart animates new candles plus the result banner shows exit reason + P/L.
- [ ] Repeat with both `market_next_open` and `limit` entries to cover the two entry types.

Keep this checklist up to date whenever the startup flow or tooling changes.
