/**
 * Fails when legal entity constants are not ready for production:
 * a value still contains a "[...]" placeholder, or a required field is
 * missing or empty.
 *
 * Only enforced when ENFORCE_LEGAL_PLACEHOLDERS=true (set in the production
 * deploy job) so local builds, CI and staging keep working until the real
 * company data has been provided.
 *
 * Usage: ENFORCE_LEGAL_PLACEHOLDERS=true bun run check:legal
 */

import { readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const LEGAL_ENTITY_PATH = resolve(
  __dirname,
  "../src/common/constants/legalEntity.ts",
)

/** Impressum fields that must be present and non-empty (§5 DDG, §18 MStV). */
const REQUIRED_FIELDS = [
  "legalName",
  "representative",
  "street",
  "postalCodeCity",
  "country",
  "editorialResponsibleName",
  "editorialResponsibleAddress",
]

// Matches `key: "value"`, `key: 'value'` and `key: \`value\`` pairs.
const STRING_PROPERTY_PATTERN = /^\s*(\w+):\s*(["'`])((?:(?!\2).)*)\2/gm

const source = readFileSync(LEGAL_ENTITY_PATH, "utf8")
const values = new Map(
  [...source.matchAll(STRING_PROPERTY_PATTERN)].map(([, key, , value]) => [
    key,
    value,
  ]),
)

const problems = [
  ...[...values]
    .filter(([, value]) => value.includes("["))
    .map(([key, value]) => `  - ${key}: placeholder "${value}"`),
  ...REQUIRED_FIELDS.filter((key) => !values.get(key)?.trim()).map(
    (key) => `  - ${key}: required but missing or empty`,
  ),
  // §5 Abs. 1 Nr. 2 DDG: besides email, a phone number or a contact form.
  ...(values.get("phone")?.trim() || values.get("contactFormPath")?.trim()
    ? []
    : ["  - phone or contactFormPath: one is required besides the email"]),
]

if (problems.length === 0) {
  console.log("Legal entity check passed: all required fields are set.")
  process.exit(0)
}

const isEnforced = process.env.ENFORCE_LEGAL_PLACEHOLDERS === "true"
const message = `Legal entity data incomplete in ${LEGAL_ENTITY_PATH}:\n${problems.join("\n")}`

if (isEnforced) {
  console.error(`ERROR: ${message}`)
  process.exit(1)
}

console.warn(
  `WARNING: ${message}\nSet ENFORCE_LEGAL_PLACEHOLDERS=true to fail on this.`,
)
