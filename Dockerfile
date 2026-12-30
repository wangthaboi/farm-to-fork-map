# ==========================================
# Stage 1: Build virtual environment
# ==========================================
FROM python:3.13-slim AS builder

WORKDIR /build

# Install build dependencies if any wheel needs compiling
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    python3-dev \
    && rm -rf /var/lib/apt/lists/*

RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY backend/requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt


# ==========================================
# Stage 2: Minimal runtime image
# ==========================================
FROM python:3.13-slim AS runtime

# Runtime libs: curl for container healthcheck, libpq5 for PostgreSQL (psycopg)
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libpq5 \
    && rm -rf /var/lib/apt/lists/*

# Non-root user and writable cache dir (photos live in Supabase Storage, not local disk)
RUN groupadd -g 10001 appgroup && \
    useradd -u 10001 -g appgroup -s /sbin/nologin -d /workspace appuser && \
    mkdir -p /workspace/backend/cache /workspace/frontend/public/map /workspace/frontend/src/data && \
    chown -R appuser:appgroup /workspace

COPY --from=builder /opt/venv /opt/venv

ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONPATH=/workspace/backend \
    CACHE_DIR=/workspace/backend/cache \
    PORT=8000

WORKDIR /workspace/backend

# Copy backend code and Alembic migrations
COPY --chown=appuser:appgroup backend/alembic.ini ./alembic.ini
COPY --chown=appuser:appgroup backend/migrations ./migrations
COPY --chown=appuser:appgroup backend/app ./app

# Copy only the two static JSON files backend/app/seed.py and demo.py read from FRONTEND_DIR
# (keeps the frontend completely untouched and out of the backend image)
COPY --chown=appuser:appgroup frontend/public/map/districts.json /workspace/frontend/public/map/districts.json
COPY --chown=appuser:appgroup frontend/src/data/chains.json /workspace/frontend/src/data/chains.json

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -f http://localhost:${PORT}/health || exit 1

# Keep --workers 1 because app/jobs/hourly.py runs inside the web process
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --workers 1"]
