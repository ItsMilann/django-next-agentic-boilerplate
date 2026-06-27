# Rani Jamara

Production-oriented Django REST Framework + Next.js boilerplate with PostgreSQL, Redis, Celery, JWT authentication, Tailwind CSS, Docker, and GitHub Actions.

## Quick start

Requirements: Docker Engine with Docker Compose v2.

```bash
cp .env.example .env
docker compose up --build
```

Open the frontend at `http://localhost:3000`, the API at `http://localhost:8000/api/v1/`, and the health check at `http://localhost:8000/health/`.

Create an administrator:

```bash
docker compose exec backend python manage.py createsuperuser
```

Run verification:

```bash
make test
make lint
```

## Architecture

- `backend/`: Django 5, DRF, custom email-based user, SimpleJWT, Celery, and pytest.
- `frontend/`: Next.js 14 App Router, strict TypeScript, TanStack Query, Axios, Zod, and Tailwind.
- `docker/`: non-root multi-stage application images and Nginx reverse proxy.
- `.github/workflows/`: backend/frontend CI and GHCR-to-VPS deployment.

Backend process startup lives in `backend/scripts/`. Gunicorn worker/timeout values and Celery concurrency can be tuned with the variables documented in the environment templates, without editing Compose commands.

The access token lives only in browser memory. The rotating refresh token is an HttpOnly cookie and is never exposed to JavaScript. API responses use one envelope and frontend responses are validated with Zod.

## Production deployment

1. Copy this repository to `/opt/rani-jamara` on the VPS.
2. Copy `.env.prod.example` to `.env.prod`, replace every placeholder, and set `BACKEND_IMAGE` and `FRONTEND_IMAGE` to the GHCR image names.
3. Terminate TLS at your load balancer (forwarding `X-Forwarded-Proto`) or replace the supplied HTTP Nginx config with your certificate setup.
4. Add GitHub environment secrets: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `GHCR_READ_TOKEN`, and `NEXT_PUBLIC_API_URL`.
5. Protect the `production` GitHub environment with required reviewers, then push to `main`.

Before launch, configure backups, monitoring/error reporting, transactional email, domain-specific CORS/CSRF values, and secret rotation.
