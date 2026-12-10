/**
 * Guard for VITE_UMAMI_SCRIPT_URL (task #313). The value becomes a <script>
 * src, so only a plain absolute https:// URL counts as configured: no
 * whitespace, no markup characters, no credentials. Anything else leaves
 * analytics off. Pure function (no import.meta) so tests can import it.
 */

const UNSAFE_CHARACTERS = /[\s<>"'`\\]/

/** True when `raw` is a plain absolute https:// URL safe to load as a script. */
export function isSafeAnalyticsScriptUrl(raw: string | undefined): boolean {
  if (!raw || UNSAFE_CHARACTERS.test(raw)) return false
  if (!raw.startsWith("https://")) return false
  try {
    const url = new URL(raw)
    return (
      url.protocol === "https:" &&
      url.hostname !== "" &&
      url.username === "" &&
      url.password === ""
    )
  } catch {
    return false
  }
}
