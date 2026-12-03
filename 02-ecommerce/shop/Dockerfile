# Start from an official image that already has Python 3.12 installed
FROM python:3.12-slim

# Copy the uv binary (a fast Python package manager) out of its official image
COPY --from=ghcr.io/astral-sh/uv:0.13.10 /uv /bin/

# Run every following command inside /app
WORKDIR /app

# Copy only the dependency list first, so Docker caches the install step below
COPY pyproject.toml uv.lock ./
# Install the exact locked dependency versions into /app/.venv
RUN uv sync --locked --no-dev

# Copy the code and product data (editing these won't re-run the install above)
COPY app.py products.json ./

# Use the virtualenv's Python, and print logs right away instead of buffering
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1

# Document that the app listens on port 5000 (nginx talks to it there)
EXPOSE 5000

# The command each container runs when it starts
CMD ["python", "app.py"]
