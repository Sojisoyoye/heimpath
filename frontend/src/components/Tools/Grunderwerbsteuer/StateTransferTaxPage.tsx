import { Link } from "@tanstack/react-router"

import {
  AGENT_COMMISSION_PERCENT,
  getStateContent,
  type ITransferTaxState,
  LAND_REGISTRY_FEE_PERCENT,
  NOTARY_FEE_PERCENT,
  TRANSFER_TAX_STATES,
  transferTaxFor,
} from "@/common/constants/grunderwerbsteuer"
import { buildBreadcrumbJsonLd } from "@/common/structuredData"
import { HiddenCostsCalculator } from "@/components/Calculators"
import { CalculatorHeadingLevel } from "@/components/Calculators/common/CalculatorLayout"
import { JsonLd } from "@/components/Common/JsonLd"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  buildFaqJsonLd,
  buildStateFaqs,
  EXAMPLE_PRICE,
  EXAMPLE_PRICES,
  formatEuro,
  formatRate,
  formatSince,
} from "./stateFaqs"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  state: ITransferTaxState
}

/******************************************************************************
                              Constants
******************************************************************************/

const INDEX_PATH = "/tools/grunderwerbsteuer"

/******************************************************************************
                              Components
******************************************************************************/

/** Example tax and total buying costs at three price points. */
function ExampleTable(props: Readonly<IProps>) {
  const { state } = props
  const otherCostsPercent = NOTARY_FEE_PERCENT + LAND_REGISTRY_FEE_PERCENT

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Purchase price</TableHead>
          <TableHead className="text-right">
            Transfer tax ({formatRate(state.rate)})
          </TableHead>
          <TableHead className="text-right">
            + notary and land registry (~{formatRate(otherCostsPercent)})
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {EXAMPLE_PRICES.map((price) => (
          <TableRow key={price}>
            <TableCell>{formatEuro(price)}</TableCell>
            <TableCell className="text-right font-medium">
              {formatEuro(transferTaxFor(price, state.rate))}
            </TableCell>
            <TableCell className="text-right">
              {formatEuro(
                transferTaxFor(price, state.rate + otherCostsPercent),
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/** Links to the other 15 state pages. */
function OtherStates(props: Readonly<IProps>) {
  const others = TRANSFER_TAX_STATES.filter((s) => s.code !== props.state.code)

  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {others.map((s) => (
        <li key={s.slug}>
          <Link
            to="/tools/grunderwerbsteuer/$state"
            params={{ state: s.slug }}
            className="underline underline-offset-4 hover:text-primary"
          >
            {s.nameEn}: {formatRate(s.rate)}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Public SEO page for one state's Grunderwerbsteuer. */
function StateTransferTaxPage(props: Readonly<IProps>) {
  const { state } = props
  const { highlight } = getStateContent(state.code)
  const faqs = buildStateFaqs(state)
  const path = `${INDEX_PATH}/${state.slug}`

  return (
    <article
      className="mx-auto w-full max-w-[640px] space-y-10"
      data-testid="state-transfer-tax-page"
    >
      <JsonLd data={buildFaqJsonLd(faqs)} />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Tools", path: "/tools" },
          { name: "Grunderwerbsteuer", path: INDEX_PATH },
          { name: state.nameEn, path },
        ])}
      />

      <Breadcrumb aria-label="Breadcrumb">
        <BreadcrumbList className="text-[13px]">
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/tools" activeOptions={{ exact: true }}>
                Tools
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link
                to="/tools/grunderwerbsteuer"
                activeOptions={{ exact: true }}
              >
                Grunderwerbsteuer
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{state.nameEn}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <header className="space-y-3">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] sm:text-[32px]">
          Grunderwerbsteuer in {state.nameEn}: {formatRate(state.rate)}
        </h1>
        <p className="text-lg text-muted-foreground">
          Property transfer tax in {state.name} is{" "}
          <strong className="text-foreground" data-testid="state-rate">
            {formatRate(state.rate)}
          </strong>{" "}
          of the purchase price
          {state.since ? ` (since ${formatSince(state.since)})` : ""}. On a{" "}
          {formatEuro(EXAMPLE_PRICE)} flat you pay{" "}
          {formatEuro(transferTaxFor(EXAMPLE_PRICE, state.rate))}.
        </p>
        {highlight && <p className="text-muted-foreground">{highlight}</p>}
      </header>

      <section className="space-y-3 border-t pt-6">
        <h2 className="text-lg font-semibold tracking-tight">
          What you pay in {state.nameEn}
        </h2>
        <ExampleTable state={state} />
      </section>

      <section className="space-y-6 border-t pt-6">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Calculate your total buying costs
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            The calculator is set to {state.nameEn}. Enter your price to see
            transfer tax, notary, land registry and agent fees together.
          </p>
        </div>
        <CalculatorHeadingLevel level={3}>
          <HiddenCostsCalculator initialValues={{ state: state.code }} />
        </CalculatorHeadingLevel>
      </section>

      <section className="space-y-3 border-t pt-6">
        <h2 className="text-lg font-semibold tracking-tight">
          Other buying costs in {state.nameEn}
        </h2>
        <ul className="list-disc space-y-1 pl-6 text-muted-foreground">
          <li>
            Notary (Notar): about {formatRate(NOTARY_FEE_PERCENT)} of the price,
            set by law (GNotKG) and the same in every state.
          </li>
          <li>
            Land registry (Grundbuch): about{" "}
            {formatRate(LAND_REGISTRY_FEE_PERCENT)}.
          </li>
          <li>
            Estate agent (Makler), if one is involved: since December 2020 the
            buyer pays at most half the commission, typically up to{" "}
            {AGENT_COMMISSION_PERCENT}% including VAT.
          </li>
        </ul>
      </section>

      <section className="space-y-4 border-t pt-6">
        <h2 className="text-lg font-semibold tracking-tight">
          Frequently asked questions
        </h2>
        {faqs.map((faq) => (
          <div key={faq.question} className="space-y-1">
            <h3 className="font-semibold">{faq.question}</h3>
            <p className="text-muted-foreground">{faq.answer}</p>
          </div>
        ))}
      </section>

      <section className="space-y-3 border-t pt-6">
        <h2 className="text-lg font-semibold tracking-tight">
          Rates in other states
        </h2>
        <OtherStates state={state} />
      </section>

      <LegalDisclaimer variant="tax" />
    </article>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { StateTransferTaxPage }
