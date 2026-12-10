// Pre-renders public routes to static HTML at build time (SSG).
// Run after `vite build` + `vite build --ssr`.
// Output: dist/index.html, dist/tools/index.html, etc.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

// Suppress React's "act" warning in Node environment
process.env.IS_REACT_ACT_ENVIRONMENT = "false"

const scriptDir = dirname(fileURLToPath(import.meta.url))
const { render } = await import("./dist/server/entry-server.js")

const template = readFileSync(resolve(scriptDir, "dist/index.html"), "utf-8")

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

for (const url of ROUTES) {
  try {
    const appHtml = await render(url)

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
    console.error(`  ✗ failed to pre-render ${url}:`, err.message)
    process.exitCode = 1
  }
}

console.log(`\nSSG complete — ${ROUTES.length} routes attempted.`)
