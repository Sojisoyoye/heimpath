/**
 * Guards the three-colour rule (viral-principles audit §1.2 decision c, §3.1):
 * black/ink text, white background, one action colour (teal `--primary`) and
 * one muted red (`--destructive`) as the only exception, for destructive
 * actions, high-risk flags, negative money and form errors. Every colour comes
 * from the theme tokens in src/index.css (text-foreground, bg-muted,
 * text-primary, text-destructive, var(--chart-N), ...).
 *
 * Flags, in frontend/src/**\/*.{ts,tsx,css}:
 * - raw Tailwind palette classes in a hue, e.g. `bg-blue-50`, `text-green-600`,
 *   `dark:border-amber-800`, `fill-red-500`. Grey families (gray, slate, zinc,
 *   neutral, stone) are not flagged.
 * - hex or rgb() colours in string literals (ts/tsx) that are not a grey or
 *   one of the token values below, e.g. a recharts `fill="#3b82f6"` or
 *   `bg-[#155dfc]`.
 * Generated files (client/*.gen.ts, routeTree.gen.ts) are skipped. jsPDF
 * colours are RGB tuples, not strings: PdfHelpers.ts keeps them to ink, grey,
 * teal and royal red by hand.
 *
 * There is no allowlist: status is icon + text, charts use var(--chart-N).
 *
 * Usage: node scripts/check-palette.mjs [files...]
 * Without arguments, scans all of src/. Exit code 1 on findings.
 */

import { readdirSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join, relative, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"

const require = createRequire(import.meta.url)
const ts = require("typescript")

const FRONTEND_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const SRC_DIR = join(FRONTEND_DIR, "src")

const HUES = [
  "blue",
  "green",
  "emerald",
  "amber",
  "orange",
  "yellow",
  "purple",
  "indigo",
  "rose",
  "cyan",
  "lime",
  "sky",
  "pink",
  "red",
  "teal",
  "violet",
  "fuchsia",
]

const UTILITIES = [
  "bg",
  "text",
  "border",
  "border-[xytrblse]",
  "fill",
  "stroke",
  "ring",
  "ring-offset",
  "from",
  "to",
  "via",
  "outline",
  "decoration",
  "divide",
  "accent",
  "caret",
  "shadow",
  "placeholder",
]

const PALETTE_CLASS = new RegExp(
  `(?<![A-Za-z0-9])(?:${UTILITIES.join("|")})-(?:${HUES.join("|")})-\\d{2,3}(?![0-9])`,
  "g",
)

/** 6/8-digit hex anywhere in a literal; 3-digit only as the whole value. */
const HEX_COLOUR = /(?<![\w&])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6})(?![\w])/g
const SHORT_HEX = /^#([0-9a-fA-F]{3})$/
const RGB_COLOUR = /rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/g

/** The non-grey token values from src/index.css (teal, royal red light/dark). */
const TOKEN_HEX = new Set(["007d70", "620000", "e88a8a"])

/** Channels this close together read as grey. */
const GREY_TOLERANCE = 12

const GENERATED_FILE = /(^|\/)(client\/.*|routeTree\.gen\.ts|.*\.gen\.ts)$/

/******************************************************************************
                              Functions
******************************************************************************/

function toPosix(path) {
  return path.split(sep).join("/")
}

function listSourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return listSourceFiles(full)
    return /\.(ts|tsx|css)$/.test(entry.name) ? [full] : []
  })
}

function isGrey(r, g, b) {
  return Math.max(r, g, b) - Math.min(r, g, b) <= GREY_TOLERANCE
}

function isAllowedHex(hex) {
  const six =
    hex.length === 3
      ? [...hex].map((c) => c + c).join("")
      : hex.slice(0, 6).toLowerCase()
  if (TOKEN_HEX.has(six)) return true
  const [r, g, b] = [0, 2, 4].map((i) =>
    Number.parseInt(six.slice(i, i + 2), 16),
  )
  return isGrey(r, g, b)
}

function lineOf(source, index) {
  return source.slice(0, index).split("\n").length
}

function paletteClassFindings(path, source) {
  return [...source.matchAll(PALETTE_CLASS)].map((m) => ({
    path,
    line: lineOf(source, m.index),
    text: m[0],
    kind: "palette class",
  }))
}

function stringLiteralText(node) {
  if (
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    ts.isTemplateHead(node) ||
    ts.isTemplateMiddle(node) ||
    ts.isTemplateTail(node)
  ) {
    const parent = node.parent
    if (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) {
      return null
    }
    return node.text
  }
  return null
}

function colourLiteralFindings(path, file, source) {
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const findings = []

  function report(node, text) {
    const { line } = sourceFile.getLineAndCharacterOfPosition(
      node.getStart(sourceFile),
    )
    findings.push({ path, line: line + 1, text, kind: "colour literal" })
  }

  function visit(node) {
    const text = stringLiteralText(node)
    if (text) {
      for (const m of text.matchAll(HEX_COLOUR)) {
        if (!isAllowedHex(m[1])) report(node, m[0])
      }
      const short = text.trim().match(SHORT_HEX)
      if (short && !isAllowedHex(short[1])) report(node, short[0])
      for (const m of text.matchAll(RGB_COLOUR)) {
        if (!isGrey(Number(m[1]), Number(m[2]), Number(m[3]))) {
          report(node, m[0])
        }
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return findings
}

function scanFile(file) {
  const path = toPosix(relative(FRONTEND_DIR, file))
  const source = readFileSync(file, "utf8")
  const findings = paletteClassFindings(path, source)
  if (/\.(ts|tsx)$/.test(file)) {
    findings.push(...colourLiteralFindings(path, file, source))
  }
  return findings
}

function selectFiles(args) {
  if (args.length === 0) return listSourceFiles(SRC_DIR)
  return args
    .map((arg) => resolve(process.cwd(), arg))
    .filter((file) => toPosix(file).startsWith(`${toPosix(SRC_DIR)}/`))
    .filter((file) => /\.(ts|tsx|css)$/.test(file))
}

/******************************************************************************
                              Main
******************************************************************************/

const files = selectFiles(process.argv.slice(2)).filter(
  (file) => !GENERATED_FILE.test(toPosix(relative(SRC_DIR, file))),
)
const findings = files.flatMap(scanFile)

if (findings.length > 0) {
  for (const f of findings) {
    console.error(`${f.path}:${f.line}  ${f.kind}  ${f.text}`)
  }
  console.error(
    `\n${findings.length} colour(s) outside the three-colour palette. Use the ` +
      "theme tokens in src/index.css (text-foreground, text-muted-foreground, " +
      "bg-muted, border-border, text-primary, text-destructive, " +
      "var(--chart-N)); status is icon + text. See the frontend-standards skill.",
  )
  process.exit(1)
}
