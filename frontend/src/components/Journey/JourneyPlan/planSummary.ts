/**
 * Plan summary helpers shared by the plan page and the plans list:
 * the quiet meta line ("Niedersachsen · Apartment · €200,000 · target 9 Mar 2027")
 * and where the user is in the plan ("Step 2 of 7", next step).
 */

import { GERMAN_STATES } from "@/common/constants"
import { formatMoney } from "@/common/utils"
import { i18next } from "@/i18n"
import { getDateLocale, getLocale } from "@/i18n/locales"
import type { JourneyPublic, JourneyStep, PropertyType } from "@/models/journey"

/******************************************************************************
                              Types
******************************************************************************/

interface IPlanPosition {
  /** 1-based number of the step the user is on (the last step when done). */
  stepNumber: number
  total: number
  completed: number
  /** The first step not done yet, or undefined when every step is done. */
  nextStep?: Pick<JourneyStep, "id" | "title" | "step_number">
  isComplete: boolean
}

/******************************************************************************
                              Constants
******************************************************************************/

const SHORT_DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
}

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * "9 Mar 2027" (dates are stored as UTC midnight). English keeps its
 * day-month order; other languages use their own date format.
 */
function formatShortDate(value: string): string {
  const locale = getLocale() === "en" ? "en-GB" : getDateLocale()
  return new Intl.DateTimeFormat(locale, SHORT_DATE_OPTIONS).format(
    new Date(value),
  )
}

/** "Leipzig, Sachsen", "Sachsen" or undefined. */
function placeName(journey: JourneyPublic): string | undefined {
  const stateName =
    GERMAN_STATES.find((s) => s.code === journey.property_location)?.name ??
    journey.property_location
  const place = [journey.property_goals?.preferred_area, stateName]
    .filter(Boolean)
    .join(", ")
  return place || undefined
}

/**
 * The plan's facts in one line. Buying: place · property · budget · target.
 * Renting: place · "Rent up to €1,400" · "move by …".
 */
function planMetaLine(journey: JourneyPublic): string {
  const isRental = journey.journey_type === "rental"
  const parts: (string | undefined)[] = [placeName(journey)]
  if (isRental) {
    if (journey.budget_euros) {
      parts.push(
        i18next.t("plan:metaLine.rentUpTo", {
          amount: formatMoney(journey.budget_euros),
        }),
      )
    }
    if (journey.target_purchase_date) {
      parts.push(
        i18next.t("plan:metaLine.moveBy", {
          date: formatShortDate(journey.target_purchase_date),
        }),
      )
    }
  } else {
    const propertyType: PropertyType = journey.property_type ?? "apartment"
    parts.push(i18next.t(`plan:propertyNouns.${propertyType}`))
    if (journey.budget_euros) parts.push(formatMoney(journey.budget_euros))
    if (journey.property_use === "rent_out")
      parts.push(i18next.t("plan:metaLine.toRentOut"))
    if (journey.target_purchase_date) {
      parts.push(
        i18next.t("plan:metaLine.target", {
          date: formatShortDate(journey.target_purchase_date),
        }),
      )
    }
  }
  return parts.filter(Boolean).join(" · ")
}

/** Where the user is: the first open step, or the last step when done. */
function planPosition(
  journey: Pick<JourneyPublic, "steps" | "current_step_number">,
): IPlanPosition {
  const steps = [...journey.steps].sort((a, b) => a.step_number - b.step_number)
  const total = steps.length
  const completed = steps.filter((s) => s.status === "completed").length
  const nextStep = steps.find(
    (s) => s.status !== "completed" && s.status !== "skipped",
  )
  const index = nextStep ? steps.indexOf(nextStep) : total - 1
  return {
    stepNumber: Math.max(index + 1, total > 0 ? 1 : 0),
    total,
    completed,
    nextStep,
    isComplete: total > 0 && !nextStep,
  }
}

/******************************************************************************
                              Export
******************************************************************************/

export { formatShortDate, planMetaLine, planPosition }
export type { IPlanPosition }
