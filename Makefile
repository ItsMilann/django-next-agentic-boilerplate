.PHONY: setup up down logs test lint

setup:
	cp .env.example .env
	docker compose build

up:
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f

test:
	docker compose run --rm backend pytest

lint:
	docker compose run --rm backend ruff check .
	docker compose run --rm frontend npm run lint
	docker compose run --rm frontend npm run typecheck
