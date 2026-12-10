import { Link } from "@tanstack/react-router"
import {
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
import { EXAMPLE_PRICE, formatEuro, formatRate, formatSince } from "./stateFaqs"

/******************************************************************************
                              Constants
******************************************************************************/

const STATES_BY_RATE = [...TRANSFER_TAX_STATES].sort(
  (a, b) => a.rate - b.rate || a.nameEn.localeCompare(b.nameEn),
)

/******************************************************************************
                              Components
******************************************************************************/

/** Public overview of Grunderwerbsteuer rates in all 16 states. */
function TransferTaxIndexPage() {
  return (
    <div className="space-y-8" data-testid="transfer-tax-index">
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Tools", path: "/tools" },
          { name: "Grunderwerbsteuer", path: "/tools/grunderwerbsteuer" },
        ])}
      />

      <header className="space-y-3">
        <h1 className={PAGE_TITLE_CLASS}>
          Grunderwerbsteuer 2026: rates in all 16 German states
        </h1>
        <p className="text-lg text-muted-foreground">
          Every property purchase in Germany is subject to transfer tax
          (Grunderwerbsteuer). Each state sets its own rate, from{" "}
          {formatRate(MIN_TRANSFER_TAX_RATE)} in Bavaria to{" "}
          {formatRate(MAX_TRANSFER_TAX_RATE)}. Pick your state for a worked
          example, the full cost calculator and common questions.
        </p>
      </header>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>State</TableHead>
            <TableHead className="text-right">Rate</TableHead>
            <TableHead className="text-right">
              Tax on {formatEuro(EXAMPLE_PRICE)}
            </TableHead>
            <TableHead className="hidden text-right sm:table-cell">
              Since
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {STATES_BY_RATE.map((s) => (
            <TableRow key={s.slug}>
              <TableCell>
                <Link
                  to="/tools/grunderwerbsteuer/$state"
                  params={{ state: s.slug }}
                  className="font-medium text-primary hover:underline"
                >
                  {s.nameEn}
                </Link>
                {s.nameEn !== s.name && (
                  <span className="ml-1 text-muted-foreground">({s.name})</span>
                )}
              </TableCell>
              <TableCell className="text-right">{formatRate(s.rate)}</TableCell>
              <TableCell className="text-right">
                {formatEuro(transferTaxFor(EXAMPLE_PRICE, s.rate))}
              </TableCell>
              <TableCell className="hidden text-right text-muted-foreground sm:table-cell">
                {s.since ? formatSince(s.since) : "unchanged"}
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
