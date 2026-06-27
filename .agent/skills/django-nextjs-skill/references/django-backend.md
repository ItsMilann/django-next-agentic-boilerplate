# Django Backend Reference

## Custom User Model (Always Do This First)

```python
# apps/users/models.py
import uuid
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models

class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Email is required')
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        return self.create_user(email, password, **extra_fields)

class User(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    first_name = models.CharField(max_length=150)
    last_name = models.CharField(max_length=150)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['first_name', 'last_name']

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.email
```

---

## Standard API Response Envelope

```python
# apps/core/responses.py
from rest_framework.response import Response

def success_response(data=None, message: str = 'Success', status: int = 200, **kwargs):
    return Response({
        'success': True,
        'message': message,
        'data': data,
    }, status=status, **kwargs)

def error_response(message: str = 'An error occurred', errors=None, status: int = 400):
    return Response({
        'success': False,
        'message': message,
        'errors': errors or {},
    }, status=status)
```

```python
# apps/core/exceptions.py
from rest_framework.views import exception_handler
from rest_framework import status
from .responses import error_response

def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is not None:
        return error_response(
            message=str(exc),
            errors=response.data,
            status=response.status_code,
        )
    return error_response(status=status.HTTP_500_INTERNAL_SERVER_ERROR)
```

---

## Viewset Patterns

### Standard CRUD Viewset
```python
# apps/users/views.py
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated, AllowAny
from apps.core.responses import success_response, error_response
from .models import User
from .serializers import UserSerializer, UserCreateSerializer
from .services import UserService

class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.filter(is_active=True)
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action == 'create':
            return UserCreateSerializer
        return UserSerializer

    def get_queryset(self):
        # Non-admin users can only see themselves
        if not self.request.user.is_staff:
            return self.queryset.filter(pk=self.request.user.pk)
        return self.queryset

    def create(self, request, *args, **kwargs):
        serializer = UserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = UserService.create_user(**serializer.validated_data)
        return success_response(
            data=UserSerializer(user).data,
            message='User created successfully',
            status=status.HTTP_201_CREATED,
        )

    @action(detail=False, methods=['get'], url_path='me')
    def me(self, request):
        return success_response(data=UserSerializer(request.user).data)
```

### URL Registration
```python
# apps/users/urls.py
from rest_framework.routers import DefaultRouter
from .views import UserViewSet

router = DefaultRouter()
router.register('users', UserViewSet, basename='user')
urlpatterns = router.urls
```

```python
# config/urls.py
from django.urls import path, include

urlpatterns = [
    path('api/v1/', include([
        path('', include('apps.users.urls')),
        path('auth/', include('apps.users.auth_urls')),
    ])),
]
```

---

## Serializer Patterns

```python
# apps/users/serializers.py
from rest_framework import serializers
from .models import User

class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'last_name', 'full_name', 'created_at']
        read_only_fields = ['id', 'created_at']

    def get_full_name(self, obj) -> str:
        return f'{obj.first_name} {obj.last_name}'.strip()

class UserCreateSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)

    def validate_email(self, value: str) -> str:
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError('A user with this email already exists.')
        return value.lower()
```

---

## Service Layer Pattern

Business logic always goes here — never in views or serializers.

```python
# apps/users/services.py
from django.db import transaction
from .models import User
from .tasks import send_welcome_email

class UserService:
    @staticmethod
    @transaction.atomic
    def create_user(email: str, password: str, **kwargs) -> User:
        user = User.objects.create_user(email=email, password=password, **kwargs)
        # Kick off async task — not in the request/response cycle
        send_welcome_email.delay(str(user.id))
        return user
```

---

## Pagination

```python
# apps/core/pagination.py
from rest_framework.pagination import PageNumberPagination

class StandardPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response(self, data):
        from .responses import success_response
        return success_response(data={
            'count': self.page.paginator.count,
            'next': self.get_next_link(),
            'previous': self.get_previous_link(),
            'results': data,
        })
```

---

## Querysets: Avoiding N+1

```python
# Always use select_related (FK/OneToOne) and prefetch_related (M2M/reverse FK)
queryset = Order.objects.select_related(
    'user', 'shipping_address'
).prefetch_related(
    'items__product'
).filter(status='active')
```

---

## Celery App Setup

```python
# config/celery.py
import os
from celery import Celery

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.production')

app = Celery('myproject')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()
```

```python
# config/__init__.py
from .celery import app as celery_app
__all__ = ('celery_app',)
```
