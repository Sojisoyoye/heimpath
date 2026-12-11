/**
 * Transaction List Component
 * Transactions as stacked cards on phones and a table from the sm breakpoint
 */

import { Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { formatDate, formatMoney } from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { PortfolioTransaction, TransactionType } from "@/models/portfolio"
import { INCOME_TYPES } from "@/models/portfolio"

interface IProps {
  transactions: PortfolioTransaction[]
  onDelete: (transactionId: string) => void
  isDeleting?: boolean
}

/******************************************************************************
                              Constants
******************************************************************************/

const TRANSACTION_TYPES: ReadonlySet<string> = new Set<TransactionType>([
  "rent_income",
  "operating_expense",
  "maintenance",
  "insurance",
  "hausgeld",
  "mortgage_interest",
  "tax_payment",
  "other_income",
  "other_expense",
])

const formatShortDate = (dateStr: string) =>
  formatDate(dateStr, { dateStyle: "medium" })

/** "+€1,350.00" for income, "−€290.00" for expenses. */
const formatAmount = (txn: PortfolioTransaction) =>
  INCOME_TYPES.includes(txn.type)
    ? formatMoney(txn.amount, { cents: true, signed: true })
    : formatMoney(-txn.amount, { cents: true })

/******************************************************************************
                              Components
******************************************************************************/

/** Type label plus recurring / auto-generated badges. */
function TypeCell(props: Readonly<{ txn: PortfolioTransaction }>) {
  const { txn } = props
  const { t } = useTranslation("portfolio")
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span>
        {TRANSACTION_TYPES.has(txn.type)
          ? t(`transactionTypes.${txn.type}`)
          : txn.type}
      </span>
      {txn.isRecurring && txn.recurrenceInterval && (
        <Badge variant="outline" className="text-xs">
          {txn.recurrenceInterval === "monthly"
            ? t("transactions.monthly")
            : t("transactions.annual")}
        </Badge>
      )}
      {txn.isGenerated && (
        <Badge variant="outline" className="text-xs text-muted-foreground">
          {t("transactions.auto")}
        </Badge>
      )}
    </div>
  )
}

/** Delete icon button shared by the card and table layouts. */
function DeleteButton(
  props: Readonly<{ onClick: () => void; disabled: boolean }>,
) {
  const { onClick, disabled } = props
  const { t } = useTranslation("portfolio")
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8 shrink-0"
      aria-label={t("transactions.delete")}
      disabled={disabled}
      onClick={onClick}
    >
      <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
    </Button>
  )
}

/** Default component. Transactions as cards below sm, a table from sm up. */
function TransactionList(props: Readonly<IProps>) {
  const { transactions, onDelete, isDeleting = false } = props
  const { t } = useTranslation("portfolio")

  if (transactions.length === 0) {
    return (
      <div className="py-8 text-center text-muted-foreground">
        {t("transactions.empty")}
      </div>
    )
  }

  return (
    <>
      {/* Phones: stacked cards, so nothing needs a sideways swipe */}
      <ul className="divide-y sm:hidden">
        {transactions.map((txn) => (
          <li
            key={txn.id}
            data-testid="transaction-card"
            className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm text-muted-foreground">
                  {formatShortDate(txn.date)}
                </span>
                <span className="text-right font-medium tabular-nums">
                  {formatAmount(txn)}
                </span>
              </div>
              <div className="text-sm">
                <TypeCell txn={txn} />
              </div>
              {txn.category && (
                <p className="truncate text-sm text-muted-foreground">
                  {txn.category}
                </p>
              )}
            </div>
            <DeleteButton
              disabled={isDeleting}
              onClick={() => onDelete(txn.id)}
            />
          </li>
        ))}
      </ul>

      <div className="hidden sm:block" data-testid="transaction-table">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("common.date")}</TableHead>
              <TableHead>{t("common.type")}</TableHead>
              <TableHead>{t("common.category")}</TableHead>
              <TableHead className="text-right">{t("common.amount")}</TableHead>
              <TableHead className="w-[50px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.map((txn) => (
              <TableRow key={txn.id}>
                <TableCell className="whitespace-nowrap">
                  {formatShortDate(txn.date)}
                </TableCell>
                <TableCell>
                  <TypeCell txn={txn} />
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {txn.category ?? "-"}
                </TableCell>
                <TableCell className="text-right font-medium">
                  {formatAmount(txn)}
                </TableCell>
                <TableCell>
                  <DeleteButton
                    disabled={isDeleting}
                    onClick={() => onDelete(txn.id)}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { TransactionList }
export default TransactionList
