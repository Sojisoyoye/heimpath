import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import {
  type ITransferTaxState,
  MAX_TRANSFER_TAX_RATE,
  MIN_TRANSFER_TAX_RATE,
  TRANSFER_TAX_STATES,
  transferTaxFor,
} from "@/common/constants/grunderwerbsteuer"
import { buildBreadcrumbJsonLd } from "@/common/structuredData"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { JsonLd } from "@/components/Common/JsonLd"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  EXAMPLE_PRICE,
  formatEuro,
  formatRate,
  formatSince,
  stateLabel,
} from "./stateFaqs"

/******************************************************************************
                              Functions
******************************************************************************/

/** States from the lowest rate, by name (in the page language) within a rate. */
function statesByRate(): ITransferTaxState[] {
  return [...TRANSFER_TAX_STATES].sort(
    (a, b) => a.rate - b.rate || stateLabel(a).localeCompare(stateLabel(b)),
  )
}

/******************************************************************************
                              Components
******************************************************************************/

/** Public overview of Grunderwerbsteuer rates in all 16 states. */
function TransferTaxIndexPage() {
  const { t } = useTranslation("tools")
  const range = {
    min: formatRate(MIN_TRANSFER_TAX_RATE),
    max: formatRate(MAX_TRANSFER_TAX_RATE),
  }

  return (
    <div className="space-y-8" data-testid="transfer-tax-index">
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: t("breadcrumb.tools"), path: "/tools" },
          { name: t("transferTax.name"), path: "/tools/grunderwerbsteuer" },
        ])}
      />

      <header className="space-y-3">
        <h1 className={PAGE_TITLE_CLASS}>{t("transferTax.index.title")}</h1>
        <p className="text-lg text-muted-foreground">
          {t("transferTax.index.intro", range)}
        </p>
      </header>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("transferTax.index.state")}</TableHead>
            <TableHead className="text-right">
              {t("transferTax.index.rate")}
            </TableHead>
            <TableHead className="text-right">
              {t("transferTax.index.taxOn", {
                price: formatEuro(EXAMPLE_PRICE),
              })}
            </TableHead>
            <TableHead className="hidden text-right sm:table-cell">
              {t("transferTax.index.since")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {statesByRate().map((s) => (
            <TableRow key={s.slug}>
              <TableCell>
                <Link
                  to="/tools/grunderwerbsteuer/$state"
                  params={{ state: s.slug }}
                  className="font-medium text-primary hover:underline"
                >
                  {stateLabel(s)}
                </Link>
                {stateLabel(s) !== s.name && (
                  <span className="ml-1 text-muted-foreground">({s.name})</span>
                )}
              </TableCell>
              <TableCell className="text-right">{formatRate(s.rate)}</TableCell>
              <TableCell className="text-right">
                {formatEuro(transferTaxFor(EXAMPLE_PRICE, s.rate))}
              </TableCell>
              <TableCell className="hidden text-right text-muted-foreground sm:table-cell">
                {s.since
                  ? formatSince(s.since)
                  : t("transferTax.index.unchanged")}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <LegalDisclaimer variant="tax" />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { TransferTaxIndexPage }
