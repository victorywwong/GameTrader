.PHONY: setup dev dev-api dev-mobile build test lint fmt

setup:
	@echo "Installing workspace deps with pnpm..."
	@pnpm i

dev: ## run api and mobile in parallel via turbo
	@pnpm dev

dev-api:
	@pnpm --filter @gametrader/types build
	@pnpm --filter @gametrader/sim-engine build
	@pnpm --filter @gametrader/api dev

dev-mobile:
	@pnpm --filter @gametrader/mobile dev -- --port 8083

build:
	@pnpm build

test:
	@pnpm test

lint:
	@pnpm lint

fmt:
	@pnpm fmt
