# HeimPath Load-Test Suite (k6)

This suite measures HeimPath API latency and error rates under realistic concurrent user traffic using [k6](https://grafana.com/docs/k6/latest/).

> **Local Docker stack only.** `load_test.js` refuses to run against any non-local host (`localhost`, `127.0.0.1`, `[::1]`, or `host.docker.internal`). **Never** point load tests at `staging.heimpath.com` or `heimpath.com`, and never enable live Anthropic or Stripe keys while running load tests.

## Load Profile & Thresholds

- **Stages (default):** ramps `50 → 250 → 500 → 1000` virtual users (30s ramp + 1m steady hold per step, then 30s ramp-down).
- **Think time:** 3–10 seconds per iteration (distributed evenly across VUs).
- **Traffic mix:** ~67% public visitors (`/glossary/`, `/laws/`, `/articles/`, `/subscriptions/passes`, `/calculators/hidden-costs/compare`) and ~33% authenticated users (`/users/me`, `/dashboard/`, `/journeys/`, `/calculators/property-evaluations`), split across English and German `Accept-Language` headers.
- **Pass thresholds:**
  - `http_req_duration`: `p(95) < 300ms`, `p(99) < 800ms`
  - `http_req_failed`: `< 0.5%` (`rate < 0.005`)

## Prerequisites (Mocked Local Stack)

Start a local PostgreSQL + Redis + FastAPI backend with external AI/payment providers **unset/mocked**:

```bash
# Example environment for the local backend under test (no real API keys):
export ENVIRONMENT=local
export LLM_API_KEY=""
export STRIPE_SECRET_KEY=""
export STRIPE_WEBHOOK_SECRET=""
export DEEPL_API_KEY=""
export WEB_CONCURRENCY=4

cd backend
uv run alembic upgrade head
uv run python app/initial_data.py
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers "$WEB_CONCURRENCY"
```

## Running the Suite

### Full Ramp (`50 → 250 → 500 → 1000` VUs)

Using Docker (no local k6 install required):

```bash
docker run --rm --network host \
  -v "$(pwd)/tests/load:/scripts:ro" \
  -e BASE_URL="http://127.0.0.1:8000" \
  -e LOAD_TEST_EMAIL="admin@example.com" \
  -e LOAD_TEST_PASSWORD="changethis" \
  grafana/k6:latest run /scripts/load_test.js
```

On macOS/Windows Docker Desktop (where `--network host` is unavailable), use `http://host.docker.internal:8000`:

```bash
docker run --rm \
  -v "$(pwd)/tests/load:/scripts:ro" \
  -e BASE_URL="http://host.docker.internal:8000" \
  -e LOAD_TEST_EMAIL="admin@example.com" \
  -e LOAD_TEST_PASSWORD="changethis" \
  grafana/k6:latest run /scripts/load_test.js
```

### Single-Plateau Capacity Probe

To isolate a single concurrency level (for example, testing 50, 250, 500, or 1000 VUs independently to find the ceiling for a given `WEB_CONCURRENCY` and DB `max_connections`):

```bash
docker run --rm --network host \
  -v "$(pwd)/tests/load:/scripts:ro" \
  -e BASE_URL="http://127.0.0.1:8000" \
  -e LOAD_TEST_EMAIL="admin@example.com" \
  -e LOAD_TEST_PASSWORD="changethis" \
  -e TARGET_VUS=500 \
  -e HOLD_DURATION=45s \
  grafana/k6:latest run /scripts/load_test.js
```

## Interpreting Results

Watch these three signals when sizing production:

1. **`http_req_duration` p95 / p99:** If p95 climbs above 300ms while CPU is saturated, increase `WEB_CONCURRENCY` (bounded by vCPU count) and container CPU limits.
2. **DB pool saturation (`500` / `504` under load):** Each backend worker uses `pool_size (3) + max_overflow (5) = 8` sync connections (plus up to 8 async connections for `/documents`). Ensure PostgreSQL `max_connections` exceeds `(16 * WEB_CONCURRENCY) + celery_connections + headroom`.
3. **Public vs. authenticated latency:** Compare `heimpath_public_duration` against `heimpath_auth_duration` to see whether database reads on `/dashboard/` or `/journeys/` are the first bottleneck.
