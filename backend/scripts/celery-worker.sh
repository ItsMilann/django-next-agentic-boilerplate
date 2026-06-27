#!/bin/sh
set -eu

echo "Starting Celery worker..."
exec celery -A config worker \
    --loglevel="${CELERY_LOG_LEVEL:-info}" \
    --concurrency="${CELERY_WORKER_CONCURRENCY:-4}"
