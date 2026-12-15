/**
 * HeimPath k6 load-test suite (local Docker stack only).
 *
 * Ramps 50 -> 250 -> 500 -> 1000 virtual users with 3-10s realistic think time
 * and asserts p95 < 300ms, p99 < 800ms, and HTTP error rate < 0.5%.
 *
 * SAFETY: Refuses to run against non-local hosts (never target staging or prod).
 */

import { check, group, sleep } from "k6"
import http from "k6/http"
import { Rate, Trend } from "k6/metrics"

const BASE_URL = (__ENV.BASE_URL || "http://localhost:8000").replace(/\/+$/, "")
const API_V1 = `${BASE_URL}/api/v1`
const LOAD_TEST_EMAIL = __ENV.LOAD_TEST_EMAIL || ""
const LOAD_TEST_PASSWORD = __ENV.LOAD_TEST_PASSWORD || ""
const TARGET_VUS = __ENV.TARGET_VUS ? Number.parseInt(__ENV.TARGET_VUS, 10) : 0
const HOLD_DURATION = __ENV.HOLD_DURATION || "1m"

const ALLOWED_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "host.docker.internal"])

function assertLocalTarget(rawUrl) {
  const match = /^https?:\/\/([^/:]+|\[::1\])(?::\d+)?(\/|$)/.exec(rawUrl)
  const host = match ? match[1].toLowerCase() : ""
  if (!ALLOWED_HOSTS.has(host)) {
    throw new Error(
      `Refusing to run load test against non-local host "${rawUrl}". ` +
        "Point BASE_URL at a local Docker stack (localhost, 127.0.0.1, or host.docker.internal) only.",
    )
  }
}

assertLocalTarget(BASE_URL)

const publicLatency = new Trend("heimpath_public_duration", true)
const authLatency = new Trend("heimpath_auth_duration", true)
const checkFailureRate = new Rate("heimpath_check_failures")

const DEFAULT_STAGES = [
  { duration: "30s", target: 50 },
  { duration: "1m", target: 50 },
  { duration: "30s", target: 250 },
  { duration: "1m", target: 250 },
  { duration: "30s", target: 500 },
  { duration: "1m", target: 500 },
  { duration: "30s", target: 1000 },
  { duration: "1m", target: 1000 },
  { duration: "30s", target: 0 },
]

function buildStages() {
  if (TARGET_VUS > 0) {
    return [
      { duration: "15s", target: TARGET_VUS },
      { duration: HOLD_DURATION, target: TARGET_VUS },
      { duration: "10s", target: 0 },
    ]
  }
  return DEFAULT_STAGES
}

export const options = {
  stages: buildStages(),
  thresholds: {
    http_req_duration: ["p(95)<300", "p(99)<800"],
    http_req_failed: ["rate<0.005"],
    heimpath_check_failures: ["rate<0.005"],
  },
  summaryTrendStats: ["avg", "min", "med", "p(90)", "p(95)", "p(99)", "max"],
}

/** Deterministic 3.0s - 10.0s think time distributed evenly across VUs/iterations. */
function thinkTimeSeconds() {
  const offset = ((__VU * 37 + __ITER * 17) % 701) / 100
  return 3 + offset
}

function recordChecks(res, tag) {
  const ok = check(res, {
    [`${tag}: status 200`]: (r) => r.status === 200,
  })
  checkFailureRate.add(!ok)
}

export function setup() {
  const health = http.get(`${API_V1}/utils/health-check/`)
  if (health.status !== 200) {
    throw new Error(`Health check failed (${health.status}) at ${API_V1}/utils/health-check/`)
  }

  let accessToken = null
  if (LOAD_TEST_EMAIL && LOAD_TEST_PASSWORD) {
    const loginRes = http.post(`${API_V1}/login/access-token`, {
      username: LOAD_TEST_EMAIL,
      password: LOAD_TEST_PASSWORD,
    })
    if (loginRes.status !== 200) {
      throw new Error(
        `Setup login failed (${loginRes.status}) for ${LOAD_TEST_EMAIL}. ` +
          "Check LOAD_TEST_EMAIL / LOAD_TEST_PASSWORD against your local DB.",
      )
    }
    const parsed = loginRes.json()
    accessToken = parsed.access_token || null
  }

  return { accessToken }
}

function runPublicFlow(lang) {
  const headers = { "Accept-Language": lang }
  const step = (__VU + __ITER) % 5

  group("public_browse", () => {
    let res
    if (step === 0) {
      res = http.get(`${API_V1}/glossary/`, { headers, tags: { endpoint: "glossary" } })
      recordChecks(res, "glossary")
    } else if (step === 1) {
      res = http.get(`${API_V1}/laws/`, { headers, tags: { endpoint: "laws" } })
      recordChecks(res, "laws")
    } else if (step === 2) {
      res = http.get(`${API_V1}/articles/`, { headers, tags: { endpoint: "articles" } })
      recordChecks(res, "articles")
    } else if (step === 3) {
      res = http.get(`${API_V1}/subscriptions/passes`, { headers, tags: { endpoint: "passes" } })
      recordChecks(res, "passes")
    } else {
      const price = 300000 + ((__VU * 25000) % 400000)
      res = http.get(
        `${API_V1}/calculators/hidden-costs/compare?price=${price}&include_agent=true`,
        { headers, tags: { endpoint: "hidden_costs_compare" } },
      )
      recordChecks(res, "hidden_costs_compare")
    }
    publicLatency.add(res.timings.duration)
  })
}

function runAuthenticatedFlow(accessToken, lang) {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    "Accept-Language": lang,
  }
  const step = (__VU + __ITER) % 4

  group("authenticated_buyer", () => {
    let res
    if (step === 0) {
      res = http.get(`${API_V1}/users/me`, { headers, tags: { endpoint: "users_me" } })
      recordChecks(res, "users_me")
    } else if (step === 1) {
      res = http.get(`${API_V1}/dashboard/`, { headers, tags: { endpoint: "dashboard" } })
      recordChecks(res, "dashboard")
    } else if (step === 2) {
      res = http.get(`${API_V1}/journeys/`, { headers, tags: { endpoint: "journeys" } })
      recordChecks(res, "journeys")
    } else {
      res = http.get(`${API_V1}/calculators/property-evaluations`, {
        headers,
        tags: { endpoint: "evaluations" },
      })
      recordChecks(res, "evaluations")
    }
    authLatency.add(res.timings.duration)
  })
}

export default function (data) {
  const lang = __VU % 3 === 0 ? "de" : "en"
  const runAuth = Boolean(data.accessToken) && __VU % 3 === 0

  if (runAuth) {
    runAuthenticatedFlow(data.accessToken, lang)
  } else {
    runPublicFlow(lang)
  }

  sleep(thinkTimeSeconds())
}
