/**
 * Property Detail Page Component
 * Displays full property info, edit button, transaction list, and income/expense totals
 */

import { Link, useNavigate } from "@tanstack/react-router"
import { ArrowLeft, Edit, MapPin, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"

import { formatEur } from "@/common/utils"
import { formatDate, formatNumber } from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  useCreateTransaction,
  useDeleteProperty,
  useDeleteTransaction,
  useUpdateProperty,
} from "@/hooks/mutations/usePortfolioMutations"
import {
  usePortfolioProperty,
  usePortfolioTransactions,
} from "@/hooks/queries/usePortfolioQueries"
import useCustomToast from "@/hooks/useCustomToast"
import type {
  PortfolioPropertyInput,
  PortfolioTransactionInput,
} from "@/models/portfolio"
import { INCOME_TYPES } from "@/models/portfolio"
import { AnlageVTab } from "./AnlageVTab"
import { PropertyFormModal } from "./PropertyFormModal"
import { RunningCostsTab } from "./RunningCostsTab"
import { TransactionFormModal } from "./TransactionFormModal"
import { TransactionList } from "./TransactionList"

interface IProps {
  propertyId: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const formatShortDate = (dateStr: string | null) =>
  dateStr ? formatDate(dateStr, { dateStyle: "medium" }) : "-"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Property detail page with transactions. */
function PropertyDetailPage(props: Readonly<IProps>) {
  const { propertyId } = props
  const { t } = useTranslation("portfolio")
  const navigate = useNavigate()
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const { data: property, isLoading, error } = usePortfolioProperty(propertyId)
  const { data: transactionsData } = usePortfolioTransactions(propertyId)

  const updateProperty = useUpdateProperty()
  const deleteProperty = useDeleteProperty()
  const createTransaction = useCreateTransaction()
  const deleteTransaction = useDeleteTransaction()

  const transactions = transactionsData?.data ?? []
  const totalIncome = transactions
    .filter((t) => INCOME_TYPES.includes(t.type))
    .reduce((sum, t) => sum + t.amount, 0)
  const totalExpenses = transactions
    .filter((t) => !INCOME_TYPES.includes(t.type))
    .reduce((sum, t) => sum + t.amount, 0)

  const handleUpdate = async (input: PortfolioPropertyInput) => {
    await updateProperty.mutateAsync(
      { id: propertyId, input },
      {
        onSuccess: () => showSuccessToast(t("detail.updated")),
        onError: () => showErrorToast(t("detail.updateFailed")),
      },
    )
  }

  const handleDelete = () => {
    deleteProperty.mutate(propertyId, {
      onSuccess: () => {
        showSuccessToast(t("detail.deleted"))
        navigate({ to: "/portfolio" })
      },
      onError: () => {
        showErrorToast(t("detail.deleteFailed"))
        setShowDeleteConfirm(false)
      },
    })
  }

  const handleCreateTransaction = async (input: PortfolioTransactionInput) => {
    await createTransaction.mutateAsync(
      { propertyId, input },
      {
        onSuccess: () => showSuccessToast(t("detail.transactionAdded")),
        onError: () => showErrorToast(t("detail.transactionAddFailed")),
      },
    )
  }

  const handleDeleteTransaction = (transactionId: string) => {
    deleteTransaction.mutate(
      { transactionId, propertyId },
      {
        onSuccess: () => showSuccessToast(t("detail.transactionDeleted")),
        onError: () => showErrorToast(t("detail.transactionDeleteFailed")),
      },
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="rounded-lg border p-6 text-center">
          <h2 className="text-lg font-semibold text-foreground">
            {t("detail.loadErrorTitle")}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("detail.loadErrorBody")}
          </p>
        </div>
      </div>
    )
  }

  if (isLoading || !property) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
        <Skeleton className="h-48" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Back + Header — hidden on print */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 print:hidden">
        <div>
          <Link
            to="/portfolio"
            className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("detail.back")}
          </Link>
          <h1 className="text-2xl font-bold">{property.address}</h1>
          <div className="mt-1 flex items-center gap-2 text-muted-foreground">
            <MapPin className="h-4 w-4" />
            {property.postcode} {property.city}
            <Badge variant="outline" className="ml-2">
              {property.isVacant ? t("common.vacant") : t("common.occupied")}
            </Badge>
          </div>
        </div>
        <div className="flex gap-2">
          <PropertyFormModal
            property={property}
            trigger={
              <Button variant="outline" size="sm">
                <Edit className="mr-2 h-4 w-4" />
                {t("detail.edit")}
              </Button>
            }
            onSubmit={handleUpdate}
            isPending={updateProperty.isPending}
          />
          <Button
            variant="outline"
            size="sm"
            className="text-destructive hover:bg-destructive/10"
            onClick={() => setShowDeleteConfirm(true)}
            disabled={deleteProperty.isPending}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            {t("detail.delete")}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="print:hidden">
          <TabsTrigger value="overview">
            {t("detail.tabs.overview")}
          </TabsTrigger>
          <TabsTrigger value="running-costs">
            {t("detail.tabs.runningCosts")}
          </TabsTrigger>
          <TabsTrigger value="tax-summary">
            {t("detail.tabs.taxSummary")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Property Details */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {t("common.purchasePrice")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {formatEur(property.purchasePrice)}
                </p>
                {property.currentValueEstimate && (
                  <p className="text-sm text-muted-foreground">
                    {t("detail.estimatedValue", {
                      value: formatEur(property.currentValueEstimate),
                    })}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {t("detail.sizeAndYear")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {formatNumber(property.squareMeters)} m²
                </p>
                {property.buildingYear && (
                  <p className="text-sm text-muted-foreground">
                    {t("detail.builtIn", { year: property.buildingYear })}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {t("detail.tenant")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {property.tenantName ?? t("detail.noTenant")}
                </p>
                {property.leaseStartDate && (
                  <p className="text-sm text-muted-foreground">
                    {t("detail.lease", {
                      start: formatShortDate(property.leaseStartDate),
                      end: formatShortDate(property.leaseEndDate),
                    })}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Income / Expense Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">
                  {t("detail.totalIncome")}
                </p>
                <p className="text-xl font-bold">+{formatEur(totalIncome)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">
                  {t("detail.totalExpenses")}
                </p>
                <p className="text-xl font-bold">-{formatEur(totalExpenses)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">
                  {t("common.netCashFlow")}
                </p>
                <p
                  className={`text-xl font-bold ${
                    totalIncome - totalExpenses >= 0
                      ? "text-foreground"
                      : "text-destructive"
                  }`}
                >
                  {formatEur(totalIncome - totalExpenses)}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Transactions */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t("detail.transactions")}</CardTitle>
              <TransactionFormModal
                trigger={
                  <Button size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    {t("common.addTransaction")}
                  </Button>
                }
                onSubmit={handleCreateTransaction}
                isPending={createTransaction.isPending}
              />
            </CardHeader>
            <CardContent>
              <TransactionList
                transactions={transactions}
                onDelete={handleDeleteTransaction}
                isDeleting={deleteTransaction.isPending}
              />
            </CardContent>
          </Card>

          {/* Notes */}
          {property.notes && (
            <Card>
              <CardHeader>
                <CardTitle>{t("detail.notes")}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                  {property.notes}
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="running-costs">
          <RunningCostsTab propertyId={propertyId} />
        </TabsContent>

        <TabsContent value="tax-summary" className="mt-6">
          <AnlageVTab
            propertyId={propertyId}
            propertyAddress={`${property.address}, ${property.postcode} ${property.city}`}
          />
        </TabsContent>
      </Tabs>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("detail.deleteTitle")}</DialogTitle>
            <DialogDescription>{t("detail.deleteBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" disabled={deleteProperty.isPending}>
                {t("common.cancel")}
              </Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteProperty.isPending}
            >
              {deleteProperty.isPending
                ? t("detail.deleting")
                : t("detail.deleteTitle")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PropertyDetailPage }
export default PropertyDetailPage
