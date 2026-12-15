// Pre-renders public routes to static HTML at build time (SSG).
// Run after `vite build` + `vite build --ssr`.
// Output: dist/index.html, dist/tools/index.html, etc.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import {
  exactPages,
  germanEnabled,
  germanPath,
  isLocalizedPage,
  readLocalizedPages,
} from "./scripts/localizedPages.mjs"

// Suppress React's "act" warning in Node environment
process.env.IS_REACT_ACT_ENVIRONMENT = "false"

const scriptDir = dirname(fileURLToPath(import.meta.url))
const { renderPage } = await import("./dist/server/entry-server.js")

const template = readFileSync(resolve(scriptDir, "dist/index.html"), "utf-8")

// Vercel serves dist/404.html with HTTP 404 for paths that match no static
// file and no rewrite in vercel.json. It is the bare app shell, so the
// router still renders its "Page not found" page, kept out of search results.
writeFileSync(
  resolve(scriptDir, "dist/404.html"),
  template.replace(
    "</head>",
    () => '    <meta name="robots" content="noindex" />\n  </head>',
  ),
)

// State transfer-tax pages share one slug list with the app and the sitemap.
// City guide pages share one slug list with the app.
const CITY_GUIDE_SLUGS = JSON.parse(
  readFileSync(
    resolve(scriptDir, "src/common/constants/cityGuides.json"),
    "utf-8",
  ),
).map((c) => c.slug)

const TRANSFER_TAX_SLUGS = JSON.parse(
  readFileSync(
    resolve(scriptDir, "src/common/constants/transferTaxStates.json"),
    "utf-8",
  ),
).map((s) => s.slug)

// Same backend as generate-sitemap.mjs: content pages load their data in
// route loaders while they are rendered here.
const API_BASE =
  process.env.SITEMAP_API_URL ??
  process.env.VITE_API_URL ??
  "http://localhost:8000"

// Article, glossary and law detail pages (task #305). The URLs come from the
// sitemap that generate-sitemap.mjs writes from the backend before the build.
// A page whose data cannot be loaded is skipped (it falls back to the SPA
// shell) instead of failing the build, so a build without a backend works.
const CONTENT_ROUTES = [
  ...readFileSync(resolve(scriptDir, "public/sitemap.xml"), "utf-8").matchAll(
    /<loc>https:\/\/[^/<]+(\/(?:articles|glossary|laws)\/[^<]+)<\/loc>/g,
  ),
].map((m) => decodeURI(m[1].replaceAll("&amp;", "&")))

const ROUTES = [
  "/",
  "/tools",
  "/tools/mortgage-calculator",
  "/tools/property-cost-calculator",
  "/tools/rent-vs-buy-calculator",
  "/tools/roi-calculator",
  "/tools/grunderwerbsteuer",
  ...TRANSFER_TAX_SLUGS.map((slug) => `/tools/grunderwerbsteuer/${slug}`),
  "/imprint",
  "/contact",
  "/privacy",
  "/terms",
  // Public content pages — high SEO value, pre-rendered for Google indexing
  // _public is a pathless layout route; URL paths don't include it
  "/mortgage-guide",
  "/glossary",
  "/laws",
  "/articles",
  "/guides",
  "/checklist",
  "/mortgages",
  "/mortgages/eu-blue-card",
  "/mortgages/110-percent-financing",
  ...CITY_GUIDE_SLUGS.map((slug) => `/guides/${slug}`),
  "/bank-account-guide",
  "/pricing",
]

// German versions (task #323), only when the build has the German flag on:
// the pages in localizedPages.json again under /de, and the content pages
// matching its "/*" prefixes (glossary terms), whose data the API then
// returns in German.
const LOCALIZED_PAGES = germanEnabled(scriptDir)
  ? readLocalizedPages(scriptDir)
  : []
// Static routes matching a "/*" prefix ("/tools/*") get a German version too.
const GERMAN_ROUTES = [
  ...new Set([
    ...exactPages(LOCALIZED_PAGES),
    ...ROUTES.filter((url) => isLocalizedPage(LOCALIZED_PAGES, url)),
  ]),
].map(germanPath)
const GERMAN_CONTENT_ROUTES = CONTENT_ROUTES.filter((url) =>
  isLocalizedPage(LOCALIZED_PAGES, url),
).map(germanPath)
const ALL_CONTENT_ROUTES = [...CONTENT_ROUTES, ...GERMAN_CONTENT_ROUTES]

const META_KEY = /<meta\s[^>]*?\b(property|name)="([^"]+)"[^>]*>/g

/** Remove template <meta> tags whose property/name the route sets too. */
function removeOverriddenMeta(html, routeTags) {
  const overridden = new Set(
    [...routeTags.matchAll(META_KEY)].map((m) => `${m[1]}=${m[2]}`),
  )
  const [head, ...rest] = html.split("</head>")
  const cleaned = head.replace(META_KEY, (tag, attr, key) =>
    overridden.has(`${attr}=${key}`) ? "" : tag,
  )
  return [cleaned, ...rest].join("</head>")
}

// Content that must survive pre-rendering: the page's one h1 and its first
// call to action. A failed check fails the build.
const CONTENT_CHECKS = {
  "/tools/roi-calculator": [
    /<h1[^>]*>German Rental Property ROI Calculator<\/h1>/,
    /See the result/,
  ],
}

function checkContent(url, html) {
  const h1Count = (html.match(/<h1[\s>]/g) ?? []).length
  if (CONTENT_CHECKS[url] && h1Count !== 1) {
    throw new Error(`expected one h1, found ${h1Count}`)
  }
  for (const pattern of CONTENT_CHECKS[url] ?? []) {
    if (!pattern.test(html)) throw new Error(`missing ${pattern}`)
  }
}

/** True when the backend answers, so content pages are worth rendering. */
async function backendReachable() {
  try {
    const res = await fetch(`${API_BASE}/api/v1/utils/health-check/`, {
      signal: AbortSignal.timeout(5000),
    })
    return res.ok
  } catch {
    return false
  }
}

const contentRoutes = (await backendReachable()) ? ALL_CONTENT_ROUTES : []
if (ALL_CONTENT_ROUTES.length > 0 && contentRoutes.length === 0) {
  console.warn(
    `  - backend at ${API_BASE} is unreachable; skipping ${ALL_CONTENT_ROUTES.length} content pages`,
  )
}
let skipped = ALL_CONTENT_ROUTES.length - contentRoutes.length
const contentSet = new Set(ALL_CONTENT_ROUTES)

for (const url of [...ROUTES, ...GERMAN_ROUTES, ...contentRoutes]) {
  const isContent = contentSet.has(url)
  try {
    const { html: appHtml, hasData } = await renderPage(url, {
      apiBase: API_BASE,
    })
    if (isContent && !hasData) {
      skipped += 1
      console.warn(`  - skipped ${url} (no data from ${API_BASE})`)
      continue
    }

    // TanStack Router renders head tags (<title>, <meta>, <link>) as part of
    // the renderToString output. Extract them and place them in <head> where
    // they belong semantically, then inject only the body content into #root.
    let headTags = ""
    let bodyHtml = appHtml

    // Extract <title>
    bodyHtml = bodyHtml.replace(/<title[^>]*>[\s\S]*?<\/title>/g, (match) => {
      headTags += match
      return ""
    })

    // Extract <meta> and <link> elements (head-only in HTML)
    bodyHtml = bodyHtml.replace(/<(?:meta|link)[^>]*\/?>/g, (match) => {
      headTags += match
      return ""
    })

    // Build the final HTML:
    // 1. Replace generic <title> with route-specific one (if SSR produced one)
    // 2. Append any remaining SSR head tags before </head>
    // 3. Inject rendered body content into #root placeholder
    // Use replacer functions to prevent $ sequences in content (e.g. $$, $&)
    // from being misinterpreted as String.replace capture-group specials.
    let html = template.replace("<!--app-html-->", () => bodyHtml)
    if (url === "/de" || url.startsWith("/de/")) {
      html = html.replace('<html lang="en">', '<html lang="de">')
    }

    if (headTags) {
      // Replace the fallback <title> with the SSR-rendered route-specific title
      const ssrTitle = headTags.match(/<title[^>]*>[\s\S]*?<\/title>/)
      if (ssrTitle) {
        html = html.replace(/<title[^>]*>[\s\S]*?<\/title>/, () => ssrTitle[0])
        headTags = headTags.replace(ssrTitle[0], "")
      }
      // Drop the template's default meta tags the route overrides (og:image,
      // og:title, description, ...): link-preview crawlers read the first
      // og:image, which would otherwise be the generic default.
      html = removeOverriddenMeta(html, headTags)
      // Append remaining meta/link tags before </head>
      if (headTags.trim()) {
        const remaining = headTags
        html = html.replace("</head>", () => `${remaining}\n  </head>`)
      }
    }

    const outPath =
      url === "/"
        ? resolve(scriptDir, "dist/index.html")
        : resolve(scriptDir, `dist${url}/index.html`)
    checkContent(url, html)
    mkdirSync(dirname(outPath), { recursive: true })
    writeFileSync(outPath, html)
    console.log(`  ✓ pre-rendered ${url}`)
  } catch (err) {
    if (isContent) {
      skipped += 1
      console.warn(`  - skipped ${url}: ${err.message}`)
      continue
    }
    console.error(`  ✗ failed to pre-render ${url}:`, err.message)
    process.exitCode = 1
  }
}

console.log(
  `\nSSG complete — ${ROUTES.length + GERMAN_ROUTES.length} static and ${ALL_CONTENT_ROUTES.length} content routes attempted, ${skipped} content routes skipped.`,
)
