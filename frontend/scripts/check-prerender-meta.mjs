// Checks the prerendered pages after `node prerender.mjs`: each one must
// have exactly one og:image, og:title and description. The template's
// defaults and the route's own tags must not both end up in <head>, because
// link-preview crawlers read the first og:image they find.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const distDir = resolve(dirname(fileURLToPath(import.meta.url)), "../dist")
const REQUIRED = [
  ["og:image", /<meta\s[^>]*property="og:image"[^>]*>/g],
  ["og:title", /<meta\s[^>]*property="og:title"[^>]*>/g],
  ["description", /<meta\s[^>]*name="description"[^>]*>/g],
  ["title", /<title[\s>]/g],
  ["twitter:title", /<meta\s[^>]*name="twitter:title"[^>]*>/g],
]
// At most one: pages without a canonical path have none.
const AT_MOST_ONE = [["canonical", /<link\s[^>]*rel="canonical"[^>]*>/g]]

/** Every dist/**\/index.html except the SSR bundle. */
function pages(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) {
      return name === "server" && dir === distDir ? [] : pages(path)
    }
    return name === "index.html" ? [path] : []
  })
}

const problems = []
const files = pages(distDir)
for (const file of files) {
  const head = readFileSync(file, "utf-8").split("</head>")[0]
  for (const [label, pattern] of REQUIRED) {
    const count = head.match(pattern)?.length ?? 0
    if (count !== 1) {
      problems.push(`${relative(distDir, file)}: ${count} × ${label}`)
    }
  }
  for (const [label, pattern] of AT_MOST_ONE) {
    const count = head.match(pattern)?.length ?? 0
    if (count > 1) {
      problems.push(`${relative(distDir, file)}: ${count} × ${label}`)
    }
  }
}

if (files.length === 0) problems.push("no prerendered pages found in dist/")
if (problems.length > 0) {
  console.error(`Prerendered meta check failed:\n  ${problems.join("\n  ")}`)
  process.exit(1)
}
console.log(`Prerendered meta check: ${files.length} pages OK`)
