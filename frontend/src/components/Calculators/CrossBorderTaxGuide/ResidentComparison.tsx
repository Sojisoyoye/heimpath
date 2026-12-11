/**
 * Resident vs Non-Resident Comparison
 * Table comparing tax treatment for residents and non-residents
 */

import { ArrowLeftRight } from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { RESIDENT_VS_NON_RESIDENT } from "./countryTaxData"

/******************************************************************************
                              Constants
******************************************************************************/

const FAVORED_STYLES = {
  resident: "text-foreground",
  "non-resident": "text-foreground",
  neutral: "text-muted-foreground",
} as const

/******************************************************************************
                              Components
******************************************************************************/

function ResidentComparison() {
  const { t } = useTranslation("taxGuide")
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ArrowLeftRight className="h-5 w-5" />
          {t("residents.title")}
        </CardTitle>
        <CardDescription>{t("residents.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-1/4">
                  {t("residents.columns.aspect")}
                </TableHead>
                <TableHead>{t("residents.columns.resident")}</TableHead>
                <TableHead>{t("residents.columns.nonResident")}</TableHead>
                <TableHead className="text-center">
                  {t("residents.columns.favored")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {RESIDENT_VS_NON_RESIDENT.map((row) => (
                <TableRow key={row.aspect}>
                  <TableCell className="font-medium">
                    {t(`residents.rows.${row.aspect}.aspect`)}
                  </TableCell>
                  <TableCell className="text-sm">
                    {t(`residents.rows.${row.aspect}.resident`)}
                  </TableCell>
                  <TableCell className="text-sm">
                    {t(`residents.rows.${row.aspect}.nonResident`)}
                  </TableCell>
                  <TableCell className="text-center">
                    <span
                      className={`text-xs font-medium ${FAVORED_STYLES[row.favored]}`}
                    >
                      {t(`residents.favored.${row.favored}`)}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ResidentComparison }
