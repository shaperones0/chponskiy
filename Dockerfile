# syntax=docker/dockerfile:1.9
FROM node:24-bookworm-slim AS frontend-assets
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY frontend/ ./frontend/
RUN npm run build

FROM python:3.12-slim-bookworm AS python-base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1

FROM python-base AS python-deps
COPY --from=ghcr.io/astral-sh/uv:0.13.14 /uv /usr/local/bin/uv
ENV UV_PROJECT_ENVIRONMENT=/opt/venv UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /app
COPY uv.lock pyproject.toml ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev --no-install-project

FROM python-base AS app
ENV PATH="/opt/venv/bin:$PATH" \
    DJANGO_DEBUG=false \
    DJANGO_DATABASE_PATH=/var/lib/chponskiy/db/db.sqlite3
WORKDIR /app
RUN groupadd --gid 10001 app \
    && useradd --uid 10001 --gid app --no-create-home --shell /usr/sbin/nologin app \
    && install -d -o app -g app -m 0750 /var/lib/chponskiy/db
COPY --from=python-deps /opt/venv /opt/venv
COPY manage.py glossary_init.csv ./
COPY chponskiy/ ./chponskiy/
COPY django_config/ ./django_config/
COPY --from=frontend-assets /src/chponskiy/static/built ./chponskiy/static/built
COPY --chmod=0755 docker-entrypoint.sh ./docker-entrypoint.sh
USER app
ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["gunicorn", "django_config.wsgi:application", "--bind", "0.0.0.0:8000"]

FROM app AS static-assets
USER root
RUN DJANGO_STATIC_ROOT=/srv/static \
    DJANGO_SECRET_KEY="$(python -c 'from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())')" \
    python manage.py collectstatic --noinput

FROM caddy:2.11.9-alpine AS proxy
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=static-assets /srv/static /srv/static

FROM app AS backend
