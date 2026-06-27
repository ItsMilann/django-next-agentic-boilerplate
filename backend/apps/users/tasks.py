import logging

from celery import shared_task
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_jitter=True,
    max_retries=3,
    name="users.send_welcome_email",
)
def send_welcome_email(self, user_id: str):
    from .models import User

    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        logger.warning("Skipping welcome email: user %s does not exist", user_id)
        return {"status": "skipped", "reason": "user_not_found"}

    send_mail(
        "Welcome",
        f"Welcome, {user.first_name}!",
        None,
        [user.email],
        fail_silently=False,
    )
    return {"status": "sent", "user_id": user_id}
