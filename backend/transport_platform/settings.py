"""
Django settings for transport_platform project.
Configuration via variables d'environnement (.env ou panneau hébergeur).
"""

from pathlib import Path
from datetime import timedelta
import os

import environ
from corsheaders.defaults import default_headers

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env(
    DEBUG=(bool, False),
    ALLOWED_HOSTS=(list, ["localhost", "127.0.0.1", "0.0.0.0", "testserver"]),
    CORS_ALLOWED_ORIGINS=(list, ["http://localhost:3000", "http://127.0.0.1:3000"]),
    CORS_ALLOW_ALL_ORIGINS=(bool, True),
    JWT_ACCESS_TOKEN_LIFETIME=(int, 60),
    JWT_REFRESH_TOKEN_LIFETIME=(int, 1440),
    THROTTLE_LOGIN=(str, "5/min"),
    THROTTLE_REGISTER=(str, "3/min"),
    THROTTLE_TOKEN_REFRESH=(str, "10/min"),
    THROTTLE_EMAIL_CODE=(str, "5/min"),
    THROTTLE_SMS_CODE=(str, "5/hour"),
    THROTTLE_SMS_CONFIRM=(str, "10/min"),
    THROTTLE_PAYMENT=(str, "10/hour"),
    THROTTLE_ANON=(str, "100/hour"),
    THROTTLE_USER=(str, "1000/hour"),
)

# Charge backend/.env en local (ignoré si absent)
_env_file = BASE_DIR / ".env"
if _env_file.exists():
    environ.Env.read_env(_env_file)

_INSECURE_SECRET_KEY = "django-insecure-change-me-before-production"
SECRET_KEY = env("SECRET_KEY", default=_INSECURE_SECRET_KEY)
DEBUG = env("DEBUG")
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS")

if not DEBUG and SECRET_KEY == _INSECURE_SECRET_KEY:
    from django.core.exceptions import ImproperlyConfigured

    raise ImproperlyConfigured("SECRET_KEY doit être défini dans l'environnement en production.")

# Sous /api/ : nginx transmet déjà ce préfixe à Django, et /admin/ reste aux pages React.
DJANGO_ADMIN_URL = env("DJANGO_ADMIN_URL", default="api/gestion-django/").strip("/") + "/"

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "django_filters",
    "accounts",
    "services",
    "matching",
    "payments",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "transport_platform.middleware.ApiMetricsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "transport_platform.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "transport_platform.wsgi.application"

# Base de données : PostgreSQL en prod (DATABASE_URL) ou SQLite en local
if env("DATABASE_URL", default=""):
    DATABASES = {"default": env.db("DATABASE_URL")}
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "fr-fr"
# Timezone du pays actif (pays/*.json via COUNTRY_CODE ou pays/active.json)
from transport_platform.country import get_timezone  # noqa: E402

TIME_ZONE = get_timezone()
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
_static_dir = BASE_DIR / "static"
STATICFILES_DIRS = [_static_dir] if _static_dir.is_dir() else []

MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "accounts.authentication.LenientJWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_THROTTLE_CLASSES": [
        "accounts.throttling.GlobalAnonRateThrottle",
        "accounts.throttling.GlobalUserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "login": env("THROTTLE_LOGIN"),
        "register": env("THROTTLE_REGISTER"),
        "token_refresh": env("THROTTLE_TOKEN_REFRESH"),
        "email_code": env("THROTTLE_EMAIL_CODE"),
        "sms_code": env("THROTTLE_SMS_CODE"),
        "sms_confirm": env("THROTTLE_SMS_CONFIRM"),
        "payment": env("THROTTLE_PAYMENT"),
        "anon": env("THROTTLE_ANON"),
        "user": env("THROTTLE_USER"),
    },
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=env("JWT_ACCESS_TOKEN_LIFETIME")),
    "REFRESH_TOKEN_LIFETIME": timedelta(minutes=env("JWT_REFRESH_TOKEN_LIFETIME")),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
}

CORS_ALLOWED_ORIGINS = env.list("CORS_ALLOWED_ORIGINS")
CORS_ALLOW_CREDENTIALS = True
# X-Client-App : ventilation web / mobile des métriques (monitoring.detect_client).
CORS_ALLOW_HEADERS = (*default_headers, "x-client-app")
CORS_ALLOW_ALL_ORIGINS = env("CORS_ALLOW_ALL_ORIGINS")

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    # La redirection HTTP -> HTTPS est déjà faite par nginx.
    SECURE_SSL_REDIRECT = env.bool("SECURE_SSL_REDIRECT", default=False)
    SECURE_HSTS_SECONDS = env.int("SECURE_HSTS_SECONDS", default=31536000)
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
    # Même valeur que nginx : deux valeurs différentes rendraient l'en-tête invalide.
    X_FRAME_OPTIONS = "SAMEORIGIN"

EMAIL_BACKEND = env(
    "EMAIL_BACKEND",
    default="django.core.mail.backends.console.EmailBackend",
)
EMAIL_HOST = env("EMAIL_HOST", default="")
EMAIL_PORT = env.int("EMAIL_PORT", default=587)
EMAIL_USE_TLS = env.bool("EMAIL_USE_TLS", default=True)
EMAIL_USE_SSL = env.bool("EMAIL_USE_SSL", default=False)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", default="")
EMAIL_TIMEOUT = env.int("EMAIL_TIMEOUT", default=20)

# Marque et adresses d'envoi (adapter par plateforme .net / .com)
APP_NAME = env("APP_NAME", default="Weozon")
FRONTEND_URL = env("FRONTEND_URL", default="http://localhost:3000")
DEFAULT_FROM_EMAIL = env(
    "DEFAULT_FROM_EMAIL",
    default=EMAIL_HOST_USER or "noreply@localhost",
)
SERVER_EMAIL = env("SERVER_EMAIL", default=DEFAULT_FROM_EMAIL)
EMAIL_REPLY_TO = env("EMAIL_REPLY_TO", default="")

# SMS (codes OTP téléphone) : "console" (affiché dans le terminal) ou "orange"
SMS_BACKEND = env("SMS_BACKEND", default="console")
SMS_TIMEOUT = env.int("SMS_TIMEOUT", default=15)
# Indicatif ajouté aux numéros saisis sans indicatif (défaut : pays actif)
SMS_DEFAULT_PHONE_PREFIX = env("SMS_DEFAULT_PHONE_PREFIX", default="")
ORANGE_SMS_CLIENT_ID = env("ORANGE_SMS_CLIENT_ID", default="")
ORANGE_SMS_CLIENT_SECRET = env("ORANGE_SMS_CLIENT_SECRET", default="")
ORANGE_SMS_SENDER_ADDRESS = env("ORANGE_SMS_SENDER_ADDRESS", default="")
ORANGE_SMS_SENDER_NAME = env("ORANGE_SMS_SENDER_NAME", default="")
# Alerte « solde bas » sur la page SMS du super admin
SMS_LOW_BALANCE_THRESHOLD = env.int("SMS_LOW_BALANCE_THRESHOLD", default=100)

# Paiement Orange Money Burkina : "simulation" (DEBUG uniquement) ou "live"
ORANGE_MONEY_BACKEND = env("ORANGE_MONEY_BACKEND", default="simulation")
ORANGE_MONEY_ALLOW_SIMULATION = env.bool("ORANGE_MONEY_ALLOW_SIMULATION", default=False)
ORANGE_MONEY_API_URL = env("ORANGE_MONEY_API_URL", default="https://testom.orange.bf:9008/payment")
ORANGE_MONEY_API_USERNAME = env("ORANGE_MONEY_API_USERNAME", default="")
ORANGE_MONEY_API_PASSWORD = env("ORANGE_MONEY_API_PASSWORD", default="")
ORANGE_MONEY_MERCHANT_MSISDN = env("ORANGE_MONEY_MERCHANT_MSISDN", default="")
ORANGE_MONEY_VERIFY_SSL = env.bool("ORANGE_MONEY_VERIFY_SSL", default=True)
ORANGE_MONEY_TIMEOUT = env.int("ORANGE_MONEY_TIMEOUT", default=45)
# Code USSD que le payeur compose pour obtenir son OTP ({montant} est remplacé)
ORANGE_MONEY_OTP_USSD = env("ORANGE_MONEY_OTP_USSD", default="*144*4*6*{montant}#")

REDIS_URL = env("REDIS_URL", default="redis://localhost:6379/0")

# Cache partagé (Redis) pour le rate limiting multi-workers Gunicorn
if env("REDIS_URL", default=""):
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": env("REDIS_URL"),
        }
    }
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "transport-platform-throttle",
        }
    }

CELERY_BROKER_URL = REDIS_URL
CELERY_RESULT_BACKEND = REDIS_URL
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TASK_SERIALIZER = "json"
CELERY_RESULT_SERIALIZER = "json"
CELERY_TIMEZONE = TIME_ZONE

AUTH_USER_MODEL = "accounts.User"

# Erreurs visibles dans les journaux gunicorn / systemd.
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "WARNING"},
    "loggers": {
        "django.request": {"handlers": ["console"], "level": "ERROR", "propagate": False},
    },
}

# Suivi des erreurs : inactif tant que SENTRY_DSN n'est pas défini.
SENTRY_DSN = env("SENTRY_DSN", default="")
if SENTRY_DSN:
    import sentry_sdk
    from sentry_sdk.integrations.django import DjangoIntegration

    sentry_sdk.init(
        dsn=SENTRY_DSN,
        integrations=[DjangoIntegration()],
        environment=env("SENTRY_ENVIRONMENT", default="development" if DEBUG else "production"),
        traces_sample_rate=env.float("SENTRY_TRACES_SAMPLE_RATE", default=0.0),
        send_default_pii=False,
    )
