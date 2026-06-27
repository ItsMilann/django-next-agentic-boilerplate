---
name: django-nextjs-production
description: >
  Production-grade full-stack scaffold and guidance for Django REST Framework + Next.js projects.
  Use this skill whenever the user is building, scaffolding, debugging, or extending a Django backend
  with a Next.js frontend — even if they only mention one side of the stack. Triggers include: Django
  REST API, DRF viewsets, serializers, JWT auth, Celery tasks, Django models, Next.js App Router,
  TanStack Query, Zod validation, Axios API client, Tailwind CSS, Docker Compose setup, GitHub Actions
  CI/CD, VPS deployment, PostgreSQL + Redis configuration, or any combination of these. Also trigger
  when the user asks to "set up a project", "add authentication", "create an API endpoint", "write a
  Celery task", "configure CORS", "set up Docker", or anything that involves connecting a Django API
  to a Next.js frontend in production.
---

# Django + Next.js Production Skill

## Stack Summary

| Layer | Technology |
|---|---|
| Backend | Django 5.x + Django REST Framework |
| Auth | SimpleJWT (access + refresh tokens) |
| Database | PostgreSQL 16 |
| Cache / Broker | Redis 7 |
| Async Tasks | Celery + Celery Beat |
| Frontend | Next.js 14 (App Router) + TypeScript strict |
| Styling | Tailwind CSS |
| Data Fetching | TanStack Query v5 + Axios |
| Validation | Zod |
| Containerization | Docker + Docker Compose |
| CI/CD | GitHub Actions |
| Deployment | Docker on VPS (self-hosted) |

---

## How to Use This Skill

1. **Identify the task type** from the list below and jump to that section.
2. **For project scaffolding**, follow the Project Structure section first.
3. **For specific features**, read the relevant reference file.
4. **Always apply** the Production Principles at the end of this file.

### Task Types → Reference Files

| Task | Reference File |
|---|---|
| Project setup, folder structure, settings | → [project-structure.md](references/project-structure.md) |
| Django models, serializers, viewsets, routing | → [django-backend.md](references/django-backend.md) |
| JWT auth, permissions, middleware | → [authentication.md](references/authentication.md) |
| Celery tasks, Beat scheduling, Redis | → [celery-tasks.md](references/celery-tasks.md) |
| Next.js pages, API calls, TanStack Query | → [nextjs-frontend.md](references/nextjs-frontend.md) |
| Zod schemas, Axios client, form handling | → [frontend-data.md](references/frontend-data.md) |
| Docker Compose, environment config | → [docker-setup.md](references/docker-setup.md) |
| GitHub Actions CI/CD, VPS deployment | → [cicd-deploy.md](references/cicd-deploy.md) |

---

## Quick Decision Guide

**"Where should this logic live?"**
- Business logic → Django service layer (`services.py`), never in views or serializers
- API shape/validation → DRF Serializer
- Frontend data contract → Zod schema (mirror the serializer shape)
- Background/slow work → Celery task
- Shared config/secrets → `.env` → `django-environ` → never hardcoded

**"How should the frontend call the backend?"**
- Always through the centralized Axios client (`lib/api.ts`)
- Always wrapped in a TanStack Query hook (`hooks/use-*.ts`)
- Always validated with Zod on response receipt

**"What pattern for auth?"**
- Access token: short-lived (15min), stored in memory (React state or Zustand)
- Refresh token: long-lived (7d), HttpOnly cookie
- Axios interceptor handles silent refresh automatically

---

## Production Principles (Always Apply)

1. **Never use `DEBUG=True` in production.** Use `django-environ` to load from `.env`.
2. **No secrets in code.** All credentials via environment variables.
3. **All endpoints require authentication** unless explicitly public. Default `DEFAULT_PERMISSION_CLASSES = [IsAuthenticated]`.
4. **CORS locked down.** `CORS_ALLOWED_ORIGINS` = explicit list, never `CORS_ALLOW_ALL_ORIGINS = True` in prod.
5. **Database connections pooled.** Use `django-db-connection-pool` or PgBouncer for production.
6. **Celery tasks are idempotent.** Always safe to retry; use `task_id` for deduplication when needed.
7. **Frontend never exposes tokens in localStorage.** Access token in memory, refresh in HttpOnly cookie.
8. **All API responses follow a consistent envelope** — see `django-backend.md`.
9. **Docker images are non-root.** Create a `appuser` in Dockerfile.
10. **GitHub Actions never has hardcoded secrets.** Use GitHub Secrets + environment protection rules.

---

## Common Pitfalls to Avoid

- ❌ `python manage.py runserver` in production — use `gunicorn` with `uvicorn` workers
- ❌ Celery `task_always_eager = True` leaking into production settings
- ❌ Forgetting `ALLOWED_HOSTS` — causes 400 errors in prod
- ❌ N+1 queries — always `select_related` / `prefetch_related` in querysets
- ❌ Missing `STATIC_ROOT` + `collectstatic` step in Docker build
- ❌ TanStack Query `staleTime: 0` on every query — causes unnecessary refetches
- ❌ Zod `.parse()` without try/catch on API responses — use `.safeParse()`
- ❌ Axios base URL hardcoded in components — always use `lib/api.ts`
