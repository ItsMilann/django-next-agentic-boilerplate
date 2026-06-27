# Project Structure Reference

## Monorepo Layout

```
my-project/
├── backend/                    # Django project root
│   ├── config/                 # Project-level Django config
│   │   ├── __init__.py
│   │   ├── settings/
│   │   │   ├── base.py         # Shared settings
│   │   │   ├── development.py  # Dev overrides
│   │   │   └── production.py   # Prod overrides
│   │   ├── urls.py
│   │   ├── wsgi.py
│   │   └── celery.py           # Celery app instance
│   ├── apps/
│   │   ├── users/              # Custom user app (always create this)
│   │   │   ├── models.py
│   │   │   ├── serializers.py
│   │   │   ├── views.py
│   │   │   ├── urls.py
│   │   │   ├── services.py     # Business logic
│   │   │   ├── tasks.py        # Celery tasks
│   │   │   └── tests/
│   │   └── core/               # Shared utilities
│   │       ├── pagination.py
│   │       ├── permissions.py
│   │       ├── responses.py    # Standard API envelope
│   │       └── exceptions.py
│   ├── manage.py
│   ├── requirements/
│   │   ├── base.txt
│   │   ├── development.txt
│   │   └── production.txt
│   └── .env.example
├── frontend/                   # Next.js project root
│   ├── src/
│   │   ├── app/                # App Router pages
│   │   │   ├── (auth)/         # Route group - auth pages
│   │   │   ├── (dashboard)/    # Route group - protected pages
│   │   │   ├── layout.tsx
│   │   │   └── providers.tsx   # TanStack Query + auth providers
│   │   ├── components/
│   │   │   ├── ui/             # shadcn-style base components
│   │   │   └── features/       # Feature-specific components
│   │   ├── hooks/              # TanStack Query hooks
│   │   │   └── use-auth.ts
│   │   ├── lib/
│   │   │   ├── api.ts          # Axios instance + interceptors
│   │   │   └── utils.ts
│   │   ├── schemas/            # Zod schemas (mirror Django serializers)
│   │   │   └── user.ts
│   │   ├── stores/             # Zustand stores (if needed)
│   │   └── types/              # TypeScript interfaces
│   ├── public/
│   ├── next.config.ts
│   ├── tailwind.config.ts
│   └── tsconfig.json
├── docker/
│   ├── backend/
│   │   └── Dockerfile
│   └── frontend/
│       └── Dockerfile
├── docker-compose.yml          # Development
├── docker-compose.prod.yml     # Production
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── deploy.yml
└── .env.example                # Root-level for Docker Compose
```

---

## Django Settings Pattern

### `config/settings/base.py`
```python
import environ
from pathlib import Path

env = environ.Env(DEBUG=(bool, False))
BASE_DIR = Path(__file__).resolve().parent.parent.parent

environ.Env.read_env(BASE_DIR / '.env')

SECRET_KEY = env('SECRET_KEY')
DEBUG = env('DEBUG')
ALLOWED_HOSTS = env.list('ALLOWED_HOSTS', default=[])

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    # Third party
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'django_filters',
    # Local
    'apps.users',
    'apps.core',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',  # serve static files
    'corsheaders.middleware.CorsMiddleware',        # must be before CommonMiddleware
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

# Database
DATABASES = {
    'default': env.db('DATABASE_URL', default='postgres://localhost/mydb')
}

# Cache + Celery via Redis
REDIS_URL = env('REDIS_URL', default='redis://localhost:6379/0')
CACHES = {
    'default': {
        'BACKEND': 'django_redis.cache.RedisCache',
        'LOCATION': REDIS_URL,
        'OPTIONS': {'CLIENT_CLASS': 'django_redis.client.DefaultClient'},
    }
}
CELERY_BROKER_URL = REDIS_URL
CELERY_RESULT_BACKEND = REDIS_URL
CELERY_ACCEPT_CONTENT = ['json']
CELERY_TASK_SERIALIZER = 'json'
CELERY_RESULT_SERIALIZER = 'json'
CELERY_TIMEZONE = 'UTC'

# Auth
AUTH_USER_MODEL = 'users.User'

# Static / Media
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_STORAGE = 'whitenoise.storage.CompressedManifestStaticFilesStorage'

# DRF
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_PAGINATION_CLASS': 'apps.core.pagination.StandardPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ],
    'EXCEPTION_HANDLER': 'apps.core.exceptions.custom_exception_handler',
}
```

### `config/settings/production.py`
```python
from .base import *

DEBUG = False

# Security
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True

# CORS - explicit list only
CORS_ALLOWED_ORIGINS = env.list('CORS_ALLOWED_ORIGINS')
CORS_ALLOW_CREDENTIALS = True

# Logging
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {
        'console': {'class': 'logging.StreamHandler'},
    },
    'root': {'handlers': ['console'], 'level': 'WARNING'},
    'loggers': {
        'django': {'handlers': ['console'], 'level': 'WARNING', 'propagate': False},
    },
}
```

---

## Requirements Files

### `requirements/base.txt`
```
Django==5.1.*
djangorestframework==3.15.*
djangorestframework-simplejwt==5.3.*
django-cors-headers==4.4.*
django-environ==0.11.*
django-redis==5.4.*
django-filter==24.*
celery==5.4.*
django-celery-beat==2.7.*
redis==5.2.*
psycopg2-binary==2.9.*
whitenoise==6.7.*
gunicorn==22.*
uvicorn[standard]==0.30.*
```

### `requirements/production.txt`
```
-r base.txt
sentry-sdk[django]==2.*
```

### `requirements/development.txt`
```
-r base.txt
pytest-django==4.*
pytest-cov==5.*
factory-boy==3.*
django-debug-toolbar==4.*
```

---

## Next.js Config

### `next.config.ts`
```typescript
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',  // Required for Docker
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.NEXT_PUBLIC_API_URL}/api/:path*`,
      },
    ]
  },
}

export default nextConfig
```

### `tsconfig.json` (strict mode)
```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```
