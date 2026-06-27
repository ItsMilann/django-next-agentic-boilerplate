# Authentication Reference (SimpleJWT)

## Django Settings

```python
# config/settings/base.py
from datetime import timedelta

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=15),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    'ALGORITHM': 'HS256',
    'AUTH_HEADER_TYPES': ('Bearer',),
    'USER_ID_FIELD': 'id',
    'USER_ID_CLAIM': 'user_id',
}
```

---

## Auth Views

```python
# apps/users/auth_urls.py
from django.urls import path
from .auth_views import (
    RegisterView, LoginView, RefreshView,
    LogoutView, PasswordChangeView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('refresh/', RefreshView.as_view(), name='token-refresh'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('password/change/', PasswordChangeView.as_view(), name='password-change'),
]
```

```python
# apps/users/auth_views.py
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError
from django.conf import settings
from apps.core.responses import success_response, error_response
from .serializers import UserCreateSerializer, UserSerializer, LoginSerializer

class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = UserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        from .services import UserService
        user = UserService.create_user(**serializer.validated_data)
        tokens = _get_tokens(user)
        response = success_response(
            data={'user': UserSerializer(user).data, 'access': tokens['access']},
            message='Registration successful',
            status=201,
        )
        _set_refresh_cookie(response, tokens['refresh'])
        return response

class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']
        tokens = _get_tokens(user)
        response = success_response(
            data={'user': UserSerializer(user).data, 'access': tokens['access']},
            message='Login successful',
        )
        _set_refresh_cookie(response, tokens['refresh'])
        return response

class RefreshView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        refresh_token = request.COOKIES.get('refresh_token')
        if not refresh_token:
            return error_response('No refresh token provided', status=401)
        try:
            token = RefreshToken(refresh_token)
            access = str(token.access_token)
            response = success_response(data={'access': access})
            _set_refresh_cookie(response, str(token))
            return response
        except TokenError:
            return error_response('Invalid or expired refresh token', status=401)

class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.COOKIES.get('refresh_token')
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except TokenError:
                pass
        response = success_response(message='Logged out successfully')
        response.delete_cookie('refresh_token')
        return response

# --- Helpers ---

def _get_tokens(user) -> dict:
    refresh = RefreshToken.for_user(user)
    return {'access': str(refresh.access_token), 'refresh': str(refresh)}

def _set_refresh_cookie(response, token: str):
    response.set_cookie(
        'refresh_token',
        token,
        httponly=True,
        secure=not settings.DEBUG,
        samesite='Lax',
        max_age=7 * 24 * 60 * 60,  # 7 days
        path='/api/v1/auth/refresh/',
    )
```

```python
# apps/users/serializers.py (auth additions)
from django.contrib.auth import authenticate

class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = authenticate(
            request=self.context.get('request'),
            username=attrs['email'],
            password=attrs['password'],
        )
        if not user:
            raise serializers.ValidationError('Invalid email or password.')
        if not user.is_active:
            raise serializers.ValidationError('Account is disabled.')
        attrs['user'] = user
        return attrs
```

---

## Custom Permissions

```python
# apps/core/permissions.py
from rest_framework.permissions import BasePermission

class IsOwnerOrAdmin(BasePermission):
    """Allow object access only to owner or admin staff."""
    def has_object_permission(self, request, view, obj):
        return request.user.is_staff or obj == request.user

class IsAdminUser(BasePermission):
    def has_permission(self, request, view):
        return request.user and request.user.is_staff
```
