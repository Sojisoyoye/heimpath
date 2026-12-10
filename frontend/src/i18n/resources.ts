/**
 * Translation resources, bundled so the first render (and the build-time
 * prerender) never waits for a download. English is the source; every other
 * language must have the same keys (a test checks).
 *
 * Add a namespace by creating locales/<lang>/<ns>.json for every language and
 * listing it here.
 */

import type { Locale } from "./locales"
import deAuth from "./locales/de/auth.json"
import deCalculators from "./locales/de/calculators.json"
import deCommon from "./locales/de/common.json"
import deErrors from "./locales/de/errors.json"
import deEvaluate from "./locales/de/evaluate.json"
import deLearn from "./locales/de/learn.json"
import deNotifications from "./locales/de/notifications.json"
import deSettings from "./locales/de/settings.json"
import deShell from "./locales/de/shell.json"
import enAuth from "./locales/en/auth.json"
import enCalculators from "./locales/en/calculators.json"
import enCommon from "./locales/en/common.json"
import enErrors from "./locales/en/errors.json"
import enEvaluate from "./locales/en/evaluate.json"
import enLearn from "./locales/en/learn.json"
import enNotifications from "./locales/en/notifications.json"
import enSettings from "./locales/en/settings.json"
import enShell from "./locales/en/shell.json"

export const DEFAULT_NS = "common"

export const resources = {
  en: {
    calculators: enCalculators,
    auth: enAuth,
    common: enCommon,
    errors: enErrors,
    evaluate: enEvaluate,
    learn: enLearn,
    notifications: enNotifications,
    settings: enSettings,
    shell: enShell,
  },
  de: {
    calculators: deCalculators,
    auth: deAuth,
    common: deCommon,
    errors: deErrors,
    evaluate: deEvaluate,
    learn: deLearn,
    notifications: deNotifications,
    settings: deSettings,
    shell: deShell,
  },
} as const satisfies Record<Locale, Record<string, unknown>>

export type Resources = (typeof resources)["en"]
