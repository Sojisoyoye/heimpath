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

const spaRewrite = vercel.rewrites.find((r) => r.destination === "/index.html")
const match = spaRewrite?.source.match(/^\/:route\(([^)]+)\)/)
if (!match) {
  console.error("vercel.json: no /:route(...) rewrite to /index.html found")
  process.exit(1)
}
const rewritten = new Set(match[1].split("|"))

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
console.log(
  `Vercel routes check: ${rewritten.size} rewritten, rest static, 404 page OK`,
)
