import { createFileRoute } from "@tanstack/react-router"

import { TransferTaxIndexPage } from "@/components/Tools/Grunderwerbsteuer/TransferTaxIndexPage"
import { toolsMeta } from "@/components/Tools/toolsMeta"

export const Route = createFileRoute("/tools/grunderwerbsteuer/")({
  component: TransferTaxIndexPage,
  head: () => ({
    ...toolsMeta(
      "Grunderwerbsteuer 2026: Rates in All 16 German States - HeimPath",
      "Property transfer tax (Grunderwerbsteuer) in every German state, from 3.5% in Bavaria to 6.5%. Worked examples and a free cost calculator in English.",
      "/tools/grunderwerbsteuer",
      "grunderwerbsteuer",
    ),
  }),
})
