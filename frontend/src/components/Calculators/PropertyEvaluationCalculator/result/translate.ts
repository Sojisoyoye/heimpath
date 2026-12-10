/**
 * Translation for the pure result helpers (verdict, ledger, severity).
 *
 * The helpers take the component's `t` from useTranslation("evaluate"). Without
 * one they fall back to English from a private i18next instance, so they stay
 * importable in Node (tests/evaluation-verdict.spec.ts) and in module-level
 * code that runs before the app's i18next is set up. No `@/` imports and no
 * react-i18next here.
 */

import { createInstance, type TFunction } from "i18next"

import en from "../../../../i18n/locales/en/evaluate.json" with { type: "json" }

/******************************************************************************
                              Types
******************************************************************************/

/** `t` bound to the evaluate namespace. */
export type EvaluateT = TFunction<"evaluate">

/******************************************************************************
                              Constants
******************************************************************************/

const english = createInstance()
english.init({
  lng: "en",
  resources: { en: { evaluate: en } },
  initAsync: false,
  interpolation: { escapeValue: false },
})

/** English `t` for the evaluate namespace, the helpers' default. */
export const englishT: EvaluateT = english.getFixedT("en", "evaluate")
