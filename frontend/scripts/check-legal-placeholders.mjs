/**
 * Fails when legal entity constants still contain "[...]" placeholders.
 *
 * Only enforced when ENFORCE_LEGAL_PLACEHOLDERS=true so existing builds and CI
 * keep working until the real company data has been provided.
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

// Matches `key: "value"` pairs inside the LEGAL_ENTITY object literal.
const STRING_PROPERTY_PATTERN = /^\s*(\w+):\s*"([^"]*)"/gm

const source = readFileSync(LEGAL_ENTITY_PATH, "utf8")
const placeholders = [...source.matchAll(STRING_PROPERTY_PATTERN)]
  .filter(([, , value]) => value.includes("["))
  .map(([, key, value]) => `  - ${key}: ${value}`)

if (placeholders.length === 0) {
  console.log("Legal entity check passed: no placeholders found.")
  process.exit(0)
}

const isEnforced = process.env.ENFORCE_LEGAL_PLACEHOLDERS === "true"
const message = `Legal entity placeholders found in ${LEGAL_ENTITY_PATH}:\n${placeholders.join("\n")}`

if (isEnforced) {
  console.error(`ERROR: ${message}`)
  process.exit(1)
}

console.warn(
  `WARNING: ${message}\nSet ENFORCE_LEGAL_PLACEHOLDERS=true to fail on this.`,
)
