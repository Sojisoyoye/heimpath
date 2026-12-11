/**
 * Transaction Form Modal Component
 * Add modal for portfolio transactions
 */

import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { LoadingButton } from "@/components/ui/loading-button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { i18next } from "@/i18n"
import type {
  CostCategory,
  PortfolioTransactionInput,
  RecurrenceInterval,
  TransactionType,
} from "@/models/portfolio"
import { COST_CATEGORIES, INCOME_TYPES } from "@/models/portfolio"

interface IProps {
  trigger: React.ReactNode
  onSubmit: (data: PortfolioTransactionInput) => void | Promise<void>
  isPending: boolean
}

/******************************************************************************
                              Constants
******************************************************************************/

const TRANSACTION_TYPES: TransactionType[] = [
  "rent_income",
  "other_income",
  "operating_expense",
  "maintenance",
  "insurance",
  "hausgeld",
  "mortgage_interest",
  "tax_payment",
  "other_expense",
]

const RECURRENCE_INTERVALS: RecurrenceInterval[] = ["monthly", "annually"]

/** Required text field whose message follows the active language. */
const required = (key: "type" | "amount" | "date") =>
  z.string().min(1, {
    error: () => i18next.t(`portfolio:transactionForm.errors.${key}`),
  })

const formSchema = z
  .object({
    type: required("type"),
    amount: required("amount"),
    date: required("date"),
    category: z.string().max(100).optional(),
    description: z.string().max(500).optional(),
    isRecurring: z.boolean(),
    recurrenceInterval: z.enum(["monthly", "annually"]).nullable().optional(),
    costCategory: z.string().optional(),
    estimatedAmount: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.isRecurring && !data.recurrenceInterval) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: i18next.t(
          "portfolio:transactionForm.errors.recurrenceInterval",
        ),
        path: ["recurrenceInterval"],
      })
    }
  })

type FormData = z.infer<typeof formSchema>

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Transaction add form modal. */
function TransactionFormModal(props: Readonly<IProps>) {
  const { trigger, onSubmit, isPending } = props
  const { t } = useTranslation("portfolio")
  const [isOpen, setIsOpen] = useState(false)

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    mode: "onBlur",
    defaultValues: {
      type: "",
      amount: "",
      date: new Date().toISOString().split("T")[0],
      category: "",
      description: "",
      isRecurring: false,
      recurrenceInterval: null,
      costCategory: "",
      estimatedAmount: "",
    },
  })

  const selectedType = form.watch("type") as TransactionType
  const isExpenseType = !!selectedType && !INCOME_TYPES.includes(selectedType)
  const isRecurring = form.watch("isRecurring")
  const selectedCostCategory = form.watch("costCategory")

  const handleSubmit = async (data: FormData) => {
    const isExpense = !INCOME_TYPES.includes(data.type as TransactionType)
    const input: PortfolioTransactionInput = {
      type: data.type as TransactionType,
      amount: Number(data.amount),
      date: data.date,
      category: data.category || null,
      description: data.description || null,
      isRecurring: data.isRecurring,
      recurrenceInterval: data.isRecurring
        ? ((data.recurrenceInterval as RecurrenceInterval) ?? null)
        : null,
      costCategory:
        isExpense && data.costCategory
          ? (data.costCategory as CostCategory)
          : null,
      estimatedAmount:
        isExpense && data.estimatedAmount ? Number(data.estimatedAmount) : null,
    }
    try {
      await onSubmit(input)
      setIsOpen(false)
      form.reset()
    } catch {
      // Keep modal open on failure — toast shown by parent
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("common.addTransaction")}</DialogTitle>
          <DialogDescription>
            {t("transactionForm.description")}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <div className="grid gap-4 py-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t("common.type")}{" "}
                      <span className="text-destructive">*</span>
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue
                            placeholder={t("transactionForm.selectType")}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {TRANSACTION_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {t(`transactionTypes.${type}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("transactionForm.amount")}{" "}
                        <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="1200"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("common.date")}{" "}
                        <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("common.category")}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t("transactionForm.categoryPlaceholder")}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("common.description")}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t(
                          "transactionForm.descriptionPlaceholder",
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {isExpenseType && (
                <FormField
                  control={form.control}
                  name="costCategory"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("transactionForm.costCategory")}</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={t(
                                "transactionForm.selectCostCategory",
                              )}
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {COST_CATEGORIES.map((category) => (
                            <SelectItem key={category} value={category}>
                              {t(`costCategories.${category}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {isExpenseType && selectedCostCategory && (
                <FormField
                  control={form.control}
                  name="estimatedAmount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("transactionForm.estimatedAmount")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder={t(
                            "transactionForm.estimatedAmountPlaceholder",
                          )}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <FormField
                control={form.control}
                name="isRecurring"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-3 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <FormLabel className="font-normal">
                      {t("transactionForm.isRecurring")}
                    </FormLabel>
                  </FormItem>
                )}
              />

              {isRecurring && (
                <FormField
                  control={form.control}
                  name="recurrenceInterval"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("transactionForm.recurrenceInterval")}{" "}
                        <span className="text-destructive">*</span>
                      </FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value ?? ""}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={t("transactionForm.selectInterval")}
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {RECURRENCE_INTERVALS.map((interval) => (
                            <SelectItem key={interval} value={interval}>
                              {t(`transactionForm.intervals.${interval}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline" disabled={isPending}>
                  {t("common.cancel")}
                </Button>
              </DialogClose>
              <LoadingButton type="submit" loading={isPending}>
                {t("common.addTransaction")}
              </LoadingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { TransactionFormModal }
export default TransactionFormModal
