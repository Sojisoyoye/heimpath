/**
 * Transaction List Component
 * Transactions as stacked cards on phones and a table from the sm breakpoint
 */

import { Trash2 } from "lucide-react"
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
import type { PortfolioTransaction } from "@/models/portfolio"
import { INCOME_TYPES } from "@/models/portfolio"

interface IProps {
  transactions: PortfolioTransaction[]
  onDelete: (transactionId: string) => void
  isDeleting?: boolean
}

/******************************************************************************
                              Constants
******************************************************************************/

const TYPE_LABELS: Record<string, string> = {
  rent_income: "Rent income",
  operating_expense: "Operating expense",
  maintenance: "Maintenance",
  insurance: "Insurance",
  hausgeld: "Hausgeld",
  mortgage_interest: "Mortgage interest",
  tax_payment: "Tax payment",
  other_income: "Other income",
  other_expense: "Other expense",
}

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
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span>{TYPE_LABELS[txn.type] ?? txn.type}</span>
      {txn.isRecurring && txn.recurrenceInterval && (
        <Badge variant="outline" className="text-xs">
          {txn.recurrenceInterval === "monthly" ? "Monthly" : "Annual"}
        </Badge>
      )}
      {txn.isGenerated && (
        <Badge variant="outline" className="text-xs text-muted-foreground">
          Auto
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
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8 shrink-0"
      aria-label="Delete transaction"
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

  if (transactions.length === 0) {
    return (
      <div className="py-8 text-center text-muted-foreground">
        No transactions recorded yet.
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
              <TableHead>Date</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Amount</TableHead>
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
