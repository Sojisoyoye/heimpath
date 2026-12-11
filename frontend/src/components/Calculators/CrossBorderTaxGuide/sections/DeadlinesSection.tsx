/**
 * Key Deadlines Section
 * List of important tax filing deadlines
 */

import { Calendar } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DEADLINE_KEYS } from "../countryTaxData"

/******************************************************************************
                              Components
******************************************************************************/

function DeadlinesSection() {
  const { t } = useTranslation("taxGuide")

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Calendar className="h-4 w-4 text-muted-foreground" />
        <h4 className="font-semibold text-sm">{t("deadlines.title")}</h4>
      </div>
      <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
        {DEADLINE_KEYS.map((key) => (
          <li key={key}>{t(`deadlines.items.${key}`)}</li>
        ))}
      </ul>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { DeadlinesSection }
