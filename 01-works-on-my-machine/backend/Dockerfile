# Pin the exact runtime and dependencies the app was written for. Anyone who
# builds this image gets Python 3.15 + Flask 3.1.3 on Debian Linux, no matter
# what is (or isn't) installed on their laptop.
FROM python:3.15-slim

COPY --from=ghcr.io/astral-sh/uv:0.13.10 /uv /uvx /bin/

ENV PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

WORKDIR /app

# Install dependencies first so this layer is cached until pyproject/uv.lock change.
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev

COPY app.py .
COPY templates/ templates/
COPY static/ static/

ENV PATH="/app/.venv/bin:$PATH"

EXPOSE 8000

CMD ["python", "app.py"]
