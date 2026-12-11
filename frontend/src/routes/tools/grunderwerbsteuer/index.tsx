import { createFileRoute } from "@tanstack/react-router"
import {
  MAX_TRANSFER_TAX_RATE,
  MIN_TRANSFER_TAX_RATE,
} from "@/common/constants/grunderwerbsteuer"
import { formatRate } from "@/components/Tools/Grunderwerbsteuer/stateFaqs"
import { TransferTaxIndexPage } from "@/components/Tools/Grunderwerbsteuer/TransferTaxIndexPage"
import { toolsMeta } from "@/components/Tools/toolsMeta"
import { i18next } from "@/i18n"

export const Route = createFileRoute("/tools/grunderwerbsteuer/")({
  component: TransferTaxIndexPage,
  head: () => ({
    ...toolsMeta(
      i18next.t("tools:transferTax.index.meta.title"),
      i18next.t("tools:transferTax.index.meta.description", {
        min: formatRate(MIN_TRANSFER_TAX_RATE),
        max: formatRate(MAX_TRANSFER_TAX_RATE),
      }),
      "/tools/grunderwerbsteuer",
      "grunderwerbsteuer",
    ),
  }),
})
