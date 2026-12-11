/**
 * Filing Requirements Section
 * List of German tax forms required for non-residents
 */

import { FileText } from "lucide-react"
import { useTranslation } from "react-i18next"

import { FILING_FORMS } from "../countryTaxData"

/******************************************************************************
                              Components
******************************************************************************/

function FilingSection() {
  const { t } = useTranslation("taxGuide")

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <FileText className="h-4 w-4 text-muted-foreground" />
        <h4 className="font-semibold text-sm">{t("filing.title")}</h4>
      </div>
      <div className="space-y-2">
        {FILING_FORMS.map((f) => (
          <div key={f.key} className="rounded-lg bg-muted/50 p-3 text-sm">
            <p className="font-medium">{f.formName}</p>
            <p className="text-muted-foreground text-xs">
              {t(`filing.forms.${f.key}.description`)}
            </p>
            <p className="text-xs mt-1">
              <strong>{t("filing.deadline")}</strong>{" "}
              {t(`filing.forms.${f.key}.deadline`)}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FilingSection }
