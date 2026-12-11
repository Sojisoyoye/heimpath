import { Link } from "@tanstack/react-router"
import { Trans, useTranslation } from "react-i18next"

import {
  AGENT_COMMISSION_PERCENT,
  type ITransferTaxState,
  LAND_REGISTRY_FEE_PERCENT,
  NOTARY_FEE_PERCENT,
  TRANSFER_TAX_STATES,
  transferTaxFor,
} from "@/common/constants/grunderwerbsteuer"
import { buildBreadcrumbJsonLd } from "@/common/structuredData"
import { formatRate as formatPlainRate } from "@/common/utils/formatters"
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
  inState,
  stateHighlight,
  stateInSentence,
  stateLabel,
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
  const { t } = useTranslation("tools")
  const otherCostsPercent = NOTARY_FEE_PERCENT + LAND_REGISTRY_FEE_PERCENT

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t("transferTax.state.table.price")}</TableHead>
          <TableHead className="text-right">
            {t("transferTax.state.table.tax", {
              rate: formatRate(state.rate),
            })}
          </TableHead>
          <TableHead className="text-right">
            {t("transferTax.state.table.other", {
              rate: formatRate(otherCostsPercent),
            })}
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
            {stateLabel(s)}: {formatRate(s.rate)}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Public SEO page for one state's Grunderwerbsteuer. */
function StateTransferTaxPage(props: Readonly<IProps>) {
  const { state } = props
  const { t } = useTranslation("tools")
  const highlight = stateHighlight(state)
  const faqs = buildStateFaqs(state)
  const path = `${INDEX_PATH}/${state.slug}`
  const names = {
    state: stateInSentence(state),
    inState: inState(state),
    germanName: state.name,
  }
  const rate = formatRate(state.rate)

  return (
    <article
      className="mx-auto w-full max-w-[640px] space-y-10"
      data-testid="state-transfer-tax-page"
    >
      <JsonLd data={buildFaqJsonLd(faqs)} />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: t("breadcrumb.tools"), path: "/tools" },
          { name: t("transferTax.name"), path: INDEX_PATH },
          { name: stateLabel(state), path },
        ])}
      />

      <Breadcrumb aria-label="Breadcrumb">
        <BreadcrumbList className="text-[13px]">
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/tools" activeOptions={{ exact: true }}>
                {t("breadcrumb.tools")}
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
                {t("transferTax.name")}
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{stateLabel(state)}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <header className="space-y-3">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] sm:text-[32px]">
          {t("transferTax.state.title", { ...names, rate })}
        </h1>
        <p className="text-lg text-muted-foreground">
          <Trans
            t={t}
            i18nKey="transferTax.state.intro"
            values={{
              ...names,
              rate,
              since: state.since
                ? t("transferTax.state.introSince", {
                    date: formatSince(state.since),
                  })
                : "",
              price: formatEuro(EXAMPLE_PRICE),
              tax: formatEuro(transferTaxFor(EXAMPLE_PRICE, state.rate)),
            }}
            components={{
              rate: (
                <strong className="text-foreground" data-testid="state-rate" />
              ),
            }}
          />
        </p>
        {highlight && <p className="text-muted-foreground">{highlight}</p>}
      </header>

      <section className="space-y-3 border-t pt-6">
        <h2 className="text-lg font-semibold tracking-tight">
          {t("transferTax.state.whatYouPay", names)}
        </h2>
        <ExampleTable state={state} />
      </section>

      <section className="space-y-6 border-t pt-6">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            {t("transferTax.state.calculate.title")}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {t("transferTax.state.calculate.body", names)}
          </p>
        </div>
        <CalculatorHeadingLevel level={3}>
          <HiddenCostsCalculator initialValues={{ state: state.code }} />
        </CalculatorHeadingLevel>
      </section>

      <section className="space-y-3 border-t pt-6">
        <h2 className="text-lg font-semibold tracking-tight">
          {t("transferTax.state.otherCosts.title", names)}
        </h2>
        <ul className="list-disc space-y-1 pl-6 text-muted-foreground">
          <li>
            {t("transferTax.state.otherCosts.notary", {
              rate: formatRate(NOTARY_FEE_PERCENT),
            })}
          </li>
          <li>
            {t("transferTax.state.otherCosts.landRegistry", {
              rate: formatRate(LAND_REGISTRY_FEE_PERCENT),
            })}
          </li>
          <li>
            {t("transferTax.state.otherCosts.agent", {
              rate: formatPlainRate(AGENT_COMMISSION_PERCENT),
            })}
          </li>
        </ul>
      </section>

      <section className="space-y-4 border-t pt-6">
        <h2 className="text-lg font-semibold tracking-tight">
          {t("transferTax.state.faqTitle")}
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
          {t("transferTax.state.otherStates")}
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
