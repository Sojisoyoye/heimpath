/**
 * DBA Treaty Section
 * Shows double taxation agreement status and details
 */

import { CheckCircle2, Shield, XCircle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import type { CountryCode, IDbaInfo } from "../types"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  code: CountryCode
  dba: IDbaInfo
}

/******************************************************************************
                              Components
******************************************************************************/

function DbaSection(props: Readonly<IProps>) {
  const { code, dba } = props
  const { t } = useTranslation("taxGuide")

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Shield className="h-4 w-4 text-muted-foreground" />
        <h4 className="font-semibold text-sm">{t("dba.title")}</h4>
        {dba.hasTreaty ? (
          <Badge variant="default">
            <CheckCircle2 aria-hidden="true" />
            {t("dba.activeTreaty")}{" "}
            {dba.treatyYear && t("dba.treatyYear", { year: dba.treatyYear })}
          </Badge>
        ) : (
          <Badge variant="default">
            <XCircle aria-hidden="true" />
            {t("dba.noTreaty")}
          </Badge>
        )}
      </div>
      <div className="rounded-lg bg-muted/50 p-4 space-y-2 text-sm">
        {dba.reliefMethod && (
          <p>
            <strong>{t("dba.reliefMethod")}</strong>{" "}
            <span className="capitalize">
              {t(`dba.reliefMethods.${dba.reliefMethod}`)}
            </span>
          </p>
        )}
        <p>
          <strong>{t("dba.rentalIncome")}</strong>{" "}
          {t(`countries.${code}.dba.rentalIncomeRule`)}
        </p>
        <p>
          <strong>{t("dba.capitalGains")}</strong>{" "}
          {t(`countries.${code}.dba.capitalGainsRule`)}
        </p>
        <p className="text-muted-foreground text-xs">
          {t(`countries.${code}.dba.notes`)}
        </p>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { DbaSection }
