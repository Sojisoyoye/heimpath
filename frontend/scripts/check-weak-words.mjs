/**
 * Flags weak words (viral-principles audit §3.2, principle 26) in user-facing
 * copy: string literals, template literal text and JSX text in
 * frontend/src/**\/*.{ts,tsx}. Comments, imports and type positions are
 * ignored. Generated files (client/*.gen.ts, routeTree.gen.ts) are skipped.
 *
 * Replace a weak word with a number, a name or a concrete fact. Where the word
 * is a domain term or must stay verbatim (a grade label, law text), add it to
 * weak-words-allowlist.json with a reason:
 * - "phrases": { "phrase": "at most", "files": ["src/x.tsx"], "reason": "..." }.
 *   Matched case-sensitively as whole words and removed from the text before
 *   matching. `files` is optional: without it the phrase is fine anywhere;
 *   with it, only in those paths (domain labels such as "Very Low").
 * - "entries": { "path": "src/x.tsx", "match": "Expert Valuation",
 *   "exact": true, "reason": "..." }. `match` is an optional, case-sensitive
 *   substring of the literal; with `"exact": true` the trimmed literal must
 *   equal it. Without `match`, the whole path is allowed.
 * Paths are relative to frontend/ and may end in "/" to cover a directory.
 * Single lower-case tokens ("easy", "most_urgent") are enum values and keys,
 * not copy, and are skipped.
 *
 * Usage: node scripts/check-weak-words.mjs [files...]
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
const ALLOWLIST_PATH = join(FRONTEND_DIR, "scripts/weak-words-allowlist.json")

/** §3.2 banned words, matched as whole words, case-insensitive. */
const BANNED_WORDS = [
  "best",
  "cheapest",
  "confidence",
  "confident",
  "confidently",
  "easily",
  "easy",
  "everything",
  "expert",
  "experts",
  "instantly",
  "invaluable",
  "many",
  "most",
  "purpose-built",
  "really",
  "serious",
  "thousands",
  "very",
]

const WORD_PATTERN = new RegExp(
  `(?<![\\w-])(${BANNED_WORDS.join("|")})(?![\\w-])`,
  "gi",
)

/** Enum values and object keys such as "easy" or "best-case". */
const IDENTIFIER_LITERAL = /^[a-z][a-z0-9_-]*$/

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
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : []
  })
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function loadAllowlist() {
  const { phrases, entries } = JSON.parse(readFileSync(ALLOWLIST_PATH, "utf8"))
  for (const item of [...phrases, ...entries]) {
    if (!(item.phrase || item.path) || !item.reason) {
      throw new Error(
        `Allowlist item needs "phrase" or "path", and "reason": ${JSON.stringify(item)}`,
      )
    }
  }
  return { phrases, entries, patternCache: new Map() }
}

function pathMatches(pattern, path) {
  return pattern.endsWith("/") ? path.startsWith(pattern) : path === pattern
}

/** Case-sensitive pattern of the phrases that apply to `path`, or null. */
function phrasePatternFor(allowlist, path) {
  if (allowlist.patternCache.has(path)) return allowlist.patternCache.get(path)
  const applicable = allowlist.phrases.filter(
    (p) => !p.files || p.files.some((file) => pathMatches(file, path)),
  )
  const pattern = applicable.length
    ? new RegExp(
        `(?<![\\w-])(${applicable.map((p) => escapeRegExp(p.phrase)).join("|")})(?![\\w-])`,
        "g",
      )
    : null
  allowlist.patternCache.set(path, pattern)
  return pattern
}

function isAllowed(entries, path, text) {
  return entries.some(
    (entry) =>
      pathMatches(entry.path, path) &&
      (!entry.match ||
        (entry.exact
          ? text.trim() === entry.match
          : text.includes(entry.match))),
  )
}

/** String-like nodes that end up as text, not module specifiers or types. */
function copyText(node) {
  if (ts.isJsxText(node)) return node.text
  if (
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    ts.isTemplateHead(node) ||
    ts.isTemplateMiddle(node) ||
    ts.isTemplateTail(node)
  ) {
    const parent = node.parent
    if (
      ts.isImportDeclaration(parent) ||
      ts.isExportDeclaration(parent) ||
      ts.isLiteralTypeNode(parent) ||
      ts.isExternalModuleReference(parent)
    ) {
      return null
    }
    return node.text
  }
  return null
}

function scanFile(file, allowlist) {
  const path = toPosix(relative(FRONTEND_DIR, file))
  const source = readFileSync(file, "utf8")
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const findings = []
  const phrasePattern = phrasePatternFor(allowlist, path)

  function visit(node) {
    const raw = copyText(node)
    if (raw && !IDENTIFIER_LITERAL.test(raw)) {
      const text = phrasePattern ? raw.replace(phrasePattern, " ") : raw
      for (const match of text.matchAll(WORD_PATTERN)) {
        if (isAllowed(allowlist.entries, path, raw)) break
        const { line } = sourceFile.getLineAndCharacterOfPosition(
          node.getStart(sourceFile),
        )
        findings.push({
          path,
          line: line + 1,
          word: match[1],
          text: raw.trim().replace(/\s+/g, " ").slice(0, 100),
        })
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return findings
}

function selectFiles(args) {
  if (args.length === 0) return listSourceFiles(SRC_DIR)
  return args
    .map((arg) => resolve(process.cwd(), arg))
    .filter((file) => toPosix(file).startsWith(`${toPosix(SRC_DIR)}/`))
    .filter((file) => /\.(ts|tsx)$/.test(file))
}

/******************************************************************************
                              Main
******************************************************************************/

const allowlist = loadAllowlist()
const files = selectFiles(process.argv.slice(2)).filter(
  (file) => !GENERATED_FILE.test(toPosix(relative(SRC_DIR, file))),
)
const findings = files.flatMap((file) => scanFile(file, allowlist))

if (findings.length > 0) {
  for (const f of findings) {
    console.error(`${f.path}:${f.line}  "${f.word}"  ${f.text}`)
  }
  console.error(
    `\n${findings.length} weak word(s) found. Use a number, a name or a fact ` +
      "instead, or add an entry with a reason to " +
      "frontend/scripts/weak-words-allowlist.json.",
  )
  process.exit(1)
}
