// Every top-level route must be reachable on Vercel: either pre-rendered to a
// static file, or listed in the SPA rewrite in vercel.json. Anything else gets
// the HTTP 404 page (dist/404.html), so a new route missing from both would
// 404 in production. Run after the build (needs dist/).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const routesDir = join(root, "src/routes")
const vercel = JSON.parse(readFileSync(join(root, "vercel.json"), "utf-8"))

// Two SPA rewrites: /:route(...)/:rest* for routes with sub-paths, and an
// exact /:route(...) for single-page routes, so an unknown sub-path such as
// /calculators/afa gets the 404 page instead of the app with HTTP 200.
const routeLists = vercel.rewrites
  .filter((r) => r.destination === "/index.html")
  .map((r) => r.source.match(/^\/:route\(([^)]+)\)(\/:rest\*)?$/))
  .filter(Boolean)
if (routeLists.length === 0) {
  console.error("vercel.json: no /:route(...) rewrite to /index.html found")
  process.exit(1)
}
const rewritten = new Set(routeLists.flatMap((m) => m[1].split("|")))
const exactOnly = new Set(
  routeLists.filter((m) => !m[2]).flatMap((m) => m[1].split("|")),
)
// Tabs of /calculators are ?tab= query params; it has no sub-routes.
if (!exactOnly.has("calculators")) {
  console.error("vercel.json: /calculators must be an exact-match rewrite")
  process.exit(1)
}

/** First URL segment of each route file, looking inside pathless layouts. */
function segments(dir) {
  const out = new Set()
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const base = name.replace(/\.tsx$/, "")
    if (base.startsWith("_")) {
      if (statSync(full).isDirectory()) {
        for (const s of segments(full)) out.add(s)
      }
      continue
    }
    if (base === "index" || base.startsWith("__")) continue
    out.add(base)
  }
  return out
}

const missing = [...segments(routesDir)].filter(
  (seg) =>
    !rewritten.has(seg) && !existsSync(join(root, "dist", seg, "index.html")),
)
if (missing.length > 0) {
  console.error(
    `Routes neither pre-rendered nor in the vercel.json SPA rewrite: ${missing.join(", ")}`,
  )
  process.exit(1)
}
if (!existsSync(join(root, "dist/404.html"))) {
  console.error("dist/404.html is missing (written by prerender.mjs)")
  process.exit(1)
}
// Staging must never be indexed: Google listed staging.heimpath.com pages
// alongside the live site before this header existed.
const stagingNoindex = vercel.headers?.some(
  (rule) =>
    rule.source === "/(.*)" &&
    rule.has?.some(
      (h) => h.type === "host" && h.value === "staging.heimpath.com",
    ) &&
    rule.headers.some(
      (h) => h.key === "X-Robots-Tag" && h.value.includes("noindex"),
    ),
)
if (!stagingNoindex) {
  console.error("vercel.json: staging.heimpath.com has no noindex header")
  process.exit(1)
}
const globalHeadersRule = vercel.headers?.find(
  (rule) => rule.source === "/(.*)" && !rule.has,
)
const globalHeaderKeys = new Set(
  globalHeadersRule?.headers?.map((h) => h.key.toLowerCase()) ?? [],
)
for (const required of [
  "x-frame-options",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
  "content-security-policy",
]) {
  if (!globalHeaderKeys.has(required)) {
    console.error(`vercel.json: missing global security header ${required}`)
    process.exit(1)
  }
}
// Crawlers and chat apps ask for these fixed paths, whatever index.html says.
for (const icon of ["favicon.ico", "apple-touch-icon.png"]) {
  if (!existsSync(join(root, "dist", icon))) {
    console.error(`dist/${icon} is missing (expected from public/)`)
    process.exit(1)
  }
}
console.log(
  `Vercel routes check: ${rewritten.size} rewritten, rest static, 404 page OK`,
)
