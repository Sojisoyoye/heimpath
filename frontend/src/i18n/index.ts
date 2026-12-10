/**
 * i18n setup (task #323): react-i18next with bundled resources.
 *
 * initI18n() runs once before the first render, in the browser (main.tsx) and
 * in the build-time prerender (entry-server.tsx). Init is synchronous because
 * the resources are bundled. changeLocale() switches language, updates
 * <html lang> and remembers the choice on this device.
 */

import i18next from "i18next"
import { initReactI18next } from "react-i18next"

import {
  DEFAULT_LOCALE,
  isLocale,
  LOCALE_STORAGE_KEY,
  type Locale,
  SUPPORTED_LOCALES,
  setCurrentLocale,
} from "./locales"
import { DEFAULT_NS, resources } from "./resources"

export * from "./locales"

function applyLocale(locale: Locale): void {
  setCurrentLocale(locale)
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale
  }
}

export function initI18n(locale: Locale = DEFAULT_LOCALE) {
  if (!i18next.isInitialized) {
    i18next.use(initReactI18next).init({
      resources,
      lng: locale,
      fallbackLng: DEFAULT_LOCALE,
      supportedLngs: [...SUPPORTED_LOCALES],
      defaultNS: DEFAULT_NS,
      ns: Object.keys(resources.en),
      initAsync: false,
      interpolation: { escapeValue: false }, // React escapes
      react: { useSuspense: false },
    })
    i18next.on("languageChanged", (lng) => {
      if (isLocale(lng)) applyLocale(lng)
    })
  } else if (i18next.language !== locale) {
    i18next.changeLanguage(locale)
  }
  applyLocale(locale)
  return i18next
}

/** The language saved on this device, if any. */
export function readDeviceLocale(): Locale | undefined {
  try {
    const value = localStorage.getItem(LOCALE_STORAGE_KEY)
    return isLocale(value) ? value : undefined
  } catch {
    return undefined
  }
}

/** Switch language and remember the choice on this device. */
export async function changeLocale(locale: Locale): Promise<void> {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    // Private mode or blocked storage: the choice lasts for this visit.
  }
  await i18next.changeLanguage(locale)
}

export { i18next }
