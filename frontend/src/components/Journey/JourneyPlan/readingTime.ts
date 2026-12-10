/**
 * Reading-time estimate for quick-plan steps.
 * Counts only what the step shows by default (title, why, tasks, CTA);
 * "Learn more" content is optional and not counted.
 */

import { i18next } from "@/i18n"
import type { JourneyStep } from "@/models/journey"

/******************************************************************************
                              Constants
******************************************************************************/

/** Average adult reading speed for plain English copy. */
const WORDS_PER_MINUTE = 200
const ROUND_TO_SECONDS = 5

/******************************************************************************
                              Functions
******************************************************************************/

function countWords(text: string | undefined): number {
  return text ? text.trim().split(/\s+/).filter(Boolean).length : 0
}

/** Seconds needed to read a step, rounded up to the next 5 seconds. */
function stepReadingSeconds(step: JourneyStep, ctaLabel?: string): number {
  const words =
    countWords(step.title) +
    countWords(step.description) +
    countWords(ctaLabel) +
    step.tasks.reduce(
      (sum, task) =>
        sum + countWords(task.title) + countWords(task.description),
      0,
    )
  const seconds = (words / WORDS_PER_MINUTE) * 60
  return Math.max(
    ROUND_TO_SECONDS,
    Math.ceil(seconds / ROUND_TO_SECONDS) * ROUND_TO_SECONDS,
  )
}

/** "20 sec" or "2 min". */
function formatDuration(seconds: number): string {
  if (seconds < 60) return i18next.t("plan:plan.seconds", { seconds })
  return i18next.t("plan:plan.minutes", { minutes: Math.ceil(seconds / 60) })
}

/** "20 sec read" or "2 min read". */
function formatReadingTime(seconds: number): string {
  return i18next.t("plan:plan.readingTime", {
    duration: formatDuration(seconds),
  })
}

/******************************************************************************
                              Export
******************************************************************************/

export { formatDuration, formatReadingTime, stepReadingSeconds }
