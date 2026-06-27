# Celery + Celery Beat Reference

## Task Pattern (Idempotent, Retryable)

```python
# apps/users/tasks.py
from celery import shared_task
from celery.utils.log import get_task_logger

logger = get_task_logger(__name__)

@shared_task(
    bind=True,
    max_retries=3,
    default_retry_delay=60,       # seconds between retries
    autoretry_for=(Exception,),   # auto-retry on any exception
    retry_backoff=True,           # exponential backoff
    retry_jitter=True,            # add jitter to avoid thundering herd
    name='users.send_welcome_email',
)
def send_welcome_email(self, user_id: str) -> dict:
    """Send welcome email. Idempotent — safe to retry."""
    from .models import User
    try:
        user = User.objects.get(id=user_id)
        # Email sending logic here
        logger.info(f'Welcome email sent to {user.email}')
        return {'status': 'sent', 'user_id': user_id}
    except User.DoesNotExist:
        logger.warning(f'User {user_id} not found — skipping welcome email')
        return {'status': 'skipped', 'reason': 'user_not_found'}
    except Exception as exc:
        logger.error(f'Failed to send welcome email to {user_id}: {exc}')
        raise self.retry(exc=exc)
```

---

## Scheduled Tasks with Celery Beat

```python
# config/settings/base.py
from celery.schedules import crontab

CELERY_BEAT_SCHEDULE = {
    'cleanup-expired-tokens': {
        'task': 'users.cleanup_expired_tokens',
        'schedule': crontab(hour=2, minute=0),   # 2 AM daily
    },
    'send-daily-digest': {
        'task': 'notifications.send_daily_digest',
        'schedule': crontab(hour=8, minute=0, day_of_week='1-5'),  # Weekdays 8 AM
    },
}
```

```python
# Persistent schedule via DB (preferred for prod — avoids config drift)
# Requires django-celery-beat in INSTALLED_APPS: 'django_celery_beat'
# Then manage via Django admin or:
from django_celery_beat.models import PeriodicTask, CrontabSchedule
import json

schedule, _ = CrontabSchedule.objects.get_or_create(
    minute='0', hour='2', day_of_week='*',
    day_of_month='*', month_of_year='*',
)
PeriodicTask.objects.update_or_create(
    name='cleanup-expired-tokens',
    defaults={
        'crontab': schedule,
        'task': 'users.cleanup_expired_tokens',
        'kwargs': json.dumps({}),
    }
)
```

---

## Chaining & Groups

```python
from celery import chain, group, chord

# Chain: process_upload → generate_thumbnail → send_notification
workflow = chain(
    process_upload.s(file_id),
    generate_thumbnail.s(),
    send_notification.s(user_id),
)
workflow.apply_async()

# Group: run tasks in parallel
job = group(
    send_email.s(user_id) for user_id in user_ids
)
job.apply_async()

# Chord: parallel tasks + callback when all done
result = chord(
    group(process_item.s(item_id) for item_id in items)
)(aggregate_results.s())
```

---

## Task Result / Status Checking (from API)

```python
# apps/core/views.py
from celery.result import AsyncResult
from rest_framework.views import APIView
from apps.core.responses import success_response, error_response

class TaskStatusView(APIView):
    def get(self, request, task_id: str):
        result = AsyncResult(task_id)
        data = {
            'task_id': task_id,
            'status': result.status,   # PENDING, STARTED, SUCCESS, FAILURE, RETRY
            'result': result.result if result.successful() else None,
        }
        if result.failed():
            return error_response('Task failed', errors={'detail': str(result.result)}, status=500)
        return success_response(data=data)
```

---

## Celery Worker Startup Commands

```bash
# Worker (handles task execution)
celery -A config worker --loglevel=info --concurrency=4

# Beat scheduler (enqueues periodic tasks)
celery -A config beat --loglevel=info --scheduler django_celery_beat.schedulers:DatabaseScheduler

# Flower (monitoring UI, optional)
celery -A config flower --port=5555
```
