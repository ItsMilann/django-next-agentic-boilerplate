from django.db import transaction

from .models import User
from .tasks import send_welcome_email


class UserService:
    @staticmethod
    @transaction.atomic
    def create_user(email: str, password: str, **kwargs) -> User:
        user = User.objects.create_user(email=email, password=password, **kwargs)
        transaction.on_commit(lambda: send_welcome_email.delay(str(user.id)))
        return user

    @staticmethod
    def change_password(user: User, new_password: str) -> None:
        user.set_password(new_password)
        user.save(update_fields=["password", "updated_at"])
