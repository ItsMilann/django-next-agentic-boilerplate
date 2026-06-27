FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends gcc libpq-dev curl \
    && rm -rf /var/lib/apt/lists/*

FROM base AS development
COPY backend/requirements/ ./requirements/
RUN pip install -r requirements/development.txt
COPY backend/ .
RUN chmod +x scripts/*.sh
EXPOSE 8000
ENTRYPOINT ["/app/scripts/entrypoint.dev.sh"]

FROM base AS production
RUN groupadd --system appuser && useradd --system --gid appuser appuser
COPY backend/requirements/ ./requirements/
RUN pip install -r requirements/production.txt
COPY --chown=appuser:appuser backend/ .
RUN chmod +x scripts/*.sh
USER appuser
EXPOSE 8000
ENTRYPOINT ["/app/scripts/entrypoint.sh"]
