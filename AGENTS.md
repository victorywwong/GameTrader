# Repository Guidelines

## Project Structure & Module Organization
- Root layout is modular to support a full‑stack app:
  - `backend/` (API, services), `frontend/` (UI), `packages/` (shared libs)
  - `tests/` for end‑to‑end and cross‑package tests
  - `scripts/` for developer tooling; `docs/` for ADRs and design notes
  - `assets/` for static files; `infra/` for IaC and deployment
- Keep module boundaries clear: shared code lives in `packages/`, not duplicated.

## Build, Test, and Development Commands
- Prefer Make wrapper tasks for consistency:
  - `make setup` — install toolchains and dependencies for all parts
  - `make dev` — run local dev servers (e.g., API + Web)
  - `make test` — run unit/integration tests with coverage
  - `make lint` / `make fmt` — lint and auto‑format
- If Make isn’t available, use native commands per workspace:
  - Frontend: `npm i && npm run dev` (or `pnpm dev`)
  - Backend (Python): `uv sync && uv run app.py` or `pytest`

## Coding Style & Naming Conventions
- JavaScript/TypeScript: 2‑space indent, Prettier + ESLint (`npm run lint`), filenames `kebab-case.ts`, React components `PascalCase.tsx`.
- Python: 4‑space indent, Black + Ruff (`make fmt`/`make lint`), modules `snake_case.py`, classes `PascalCase`.
- Avoid implicit magic; prefer explicit types, small functions, and pure modules in `packages/`.

## Testing Guidelines
- Place tests next to code or in `tests/` mirroring structure.
- Naming: JS `*.spec.ts`, Python `test_*.py`.
- Aim for ≥80% line coverage; include at least one integration test per feature.
- Run locally: `make test` (or `npm test`, `pytest`).

## Commit & Pull Request Guidelines
- Use Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`.
- One logical change per PR; include description, screenshots (UI), and linked issues.
- Add notes on breaking changes and migration steps when applicable.

## Security & Configuration
- Never commit secrets. Use `.env.local` and example files (`.env.example`).
- Validate inputs at boundaries (API/controllers) and sanitize external data.
- Keep dependencies updated; prefer pinned versions and lockfiles.

## Agent‑Specific Instructions
- Follow these guidelines for any edits; minimize unrelated refactors.
- Prefer Make tasks over ad‑hoc commands; update docs when adding new scripts.
