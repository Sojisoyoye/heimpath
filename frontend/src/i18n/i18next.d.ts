// Typed translation keys: t("missing.key") fails tsc.
import "i18next"
import type { DEFAULT_NS, Resources } from "./resources"

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: typeof DEFAULT_NS
    resources: Resources
  }
}
