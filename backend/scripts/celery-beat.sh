#!/bin/sh
set -eu

echo "Starting Celery Beat..."
exec celery -A config beat \
    --loglevel="${CELERY_LOG_LEVEL:-info}" \
    --scheduler django_celery_beat.schedulers:DatabaseScheduler
