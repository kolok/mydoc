.PHONY: help install fix format format-check lint lint-fix typecheck test verify check ci

help:
	@echo "Targets:"
	@echo "  make install       - install dependencies (pnpm)"
	@echo "  make fix           - format + eslint --fix"
	@echo "  make format        - prettier --write"
	@echo "  make format-check  - prettier --check"
	@echo "  make lint          - eslint"
	@echo "  make lint-fix      - eslint --fix"
	@echo "  make typecheck     - TypeScript"
	@echo "  make test          - vitest"
	@echo "  make verify        - typecheck + format-check + lint + test"
	@echo "  make check         - alias for verify (CI / pre-push)"
	@echo "  make ci            - alias for verify"

install:
	pnpm install

fix:
	pnpm format && pnpm lint:fix

format:
	pnpm format

format-check:
	pnpm format:check

lint:
	pnpm lint

lint-fix:
	pnpm lint:fix

typecheck:
	pnpm typecheck

test:
	pnpm test

verify:
	pnpm verify

check: verify

ci: verify