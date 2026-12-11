/**
 * Learn content the API serves in German (task #323).
 *
 * Glossary terms, laws and articles come from the backend, which answers in
 * the request language for every content type that has a German catalogue
 * (backend/app/content_i18n). German copy that links to a type not listed
 * here says the content is in English ("Artikel (auf Englisch)"). Add a type
 * once its German catalogue lands; that removes the note everywhere.
 */

import { i18next } from "@/i18n"
import { getLocale } from "@/i18n/locales"

export type ContentType = "glossary" | "laws" | "articles"

export const TRANSLATED_CONTENT_TYPES: readonly ContentType[] = [
  "glossary",
  "laws",
  "articles",
]

type InEnglishNotes = Record<`${ContentType}InEnglish`, string>

/** True when the API serves this content type in the current language. */
export function isContentTranslated(type: ContentType): boolean {
  return getLocale() === "en" || TRANSLATED_CONTENT_TYPES.includes(type)
}

function note(type: ContentType): string {
  return isContentTranslated(type) ? "" : i18next.t("common:inEnglishNote")
}

/**
 * Interpolation values for copy that names a content type, e.g.
 * "Gesetze{{lawsInEnglish}}": " (auf Englisch)" for content still in
 * English, "" otherwise.
 */
export function inEnglishNotes(): InEnglishNotes {
  return {
    glossaryInEnglish: note("glossary"),
    lawsInEnglish: note("laws"),
    articlesInEnglish: note("articles"),
  }
}
