/**
 * Calculators Page
 * Financial calculators for property investment
 */

import { createFileRoute, useNavigate } from "@tanstack/react-router"
import {
  ArrowLeft,
  ArrowUpDown,
  Building2,
  Calculator,
  CalendarClock,
  ChevronRight,
  ClipboardList,
  Euro,
  Globe,
  Home,
  MapPin,
  Scale,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  Zap,
} from "lucide-react"
import type { ElementType } from "react"
import { useEffect, useRef, useState } from "react"
import { GERMAN_STATES } from "@/common/constants"
import { FEATURES } from "@/common/constants/features"
import type { LegalDisclaimerVariant } from "@/common/constants/legalDisclaimer"
import {
  AfaCalculator,
  CityComparison,
  CrossBorderTaxGuide,
  GegRetrofitCalculator,
  GrundsteuerCalculator,
  HiddenCostsCalculator,
  MortgageAmortisation,
  MortgageEligibilityChecker,
  OwnershipComparison,
  PropertyEvaluationCalculator,
  RentAnalyser,
  SpeculationTaxCalculator,
  StateComparison,
  TenantTrapCalculator,
} from "@/components/Calculators"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

/******************************************************************************
                              Route
******************************************************************************/

const STATE_CODES = new Set<string>(GERMAN_STATES.map((s) => s.code))

export const Route = createFileRoute("/_layout/calculators")({
  component: CalculatorsPage,
  validateSearch: (
    search: Record<string, unknown>,
  ): { tab?: string; purchasePrice?: number; state?: string } => ({
    tab: (search.tab as string) || undefined,
    state:
      typeof search.state === "string" && STATE_CODES.has(search.state)
        ? search.state
        : undefined,
    purchasePrice:
      typeof search.purchasePrice === "number"
        ? search.purchasePrice
        : typeof search.purchasePrice === "string"
          ? Number.parseFloat(search.purchasePrice) || undefined
          : undefined,
  }),
  head: () => ({
    meta: [{ title: "Calculators - HeimPath" }],
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

interface ICalculatorItem {
  tab: string
  label: string
  description: string
  icon: ElementType
  /** RDG/StBerG disclaimer flavour shown below this calculator's results. */
  disclaimerVariant: LegalDisclaimerVariant
  /** Beyond the MVP set — shown only with `FEATURES.advancedCalculators`. */
  advanced?: true
}

interface ICategory {
  id: string
  label: string
  items: ICalculatorItem[]
}

const ALL_CATEGORIES: ICategory[] = [
  {
    id: "buying",
    label: "Buying & Evaluating",
    items: [
      {
        tab: "costs",
        disclaimerVariant: "tax",
        label: "Hidden Costs",
        description: "Calculate purchase fees, taxes and notary costs",
        icon: Euro,
      },
      {
        tab: "property-evaluation",
        disclaimerVariant: "tax",
        label: "Property Evaluation",
        description:
          "Yield, cashflow, AfA depreciation and multi-year investment model",
        icon: ClipboardList,
      },
      {
        tab: "compare",
        disclaimerVariant: "tax",
        label: "State Comparison",
        description:
          "Compare Grunderwerbsteuer (Property Transfer Tax) rates across German states",
        icon: ArrowUpDown,
        advanced: true,
      },
      {
        tab: "cities",
        disclaimerVariant: "financial",
        label: "City Compare",
        description: "Side-by-side investment comparison across cities",
        icon: Building2,
        advanced: true,
      },
      {
        tab: "afa",
        disclaimerVariant: "tax",
        label: "Depreciation (AfA)",
        description: "Annual depreciation deductions on rental property",
        icon: TrendingDown,
        advanced: true,
      },
    ],
  },
  {
    id: "financing",
    label: "Financing & Renting",
    items: [
      {
        tab: "eligibility",
        disclaimerVariant: "financial",
        label: "Mortgage Eligibility Checker",
        description:
          "Lender access overview and numeric eligibility score for foreign buyers",
        icon: ShieldCheck,
      },
      {
        tab: "mortgage",
        disclaimerVariant: "financial",
        label: "Mortgage Amortisation",
        description: "Monthly repayment schedule and interest breakdown",
        icon: CalendarClock,
      },
      {
        tab: "rent-analyser",
        disclaimerVariant: "combined",
        label: "Rent Analyser",
        description:
          "Market rent estimate (Mietspiegel) and Mietpreisbremse compliance check in one tool",
        icon: MapPin,
      },
    ],
  },
  {
    id: "tax",
    label: "Tax & Ownership",
    items: [
      {
        tab: "ownership",
        disclaimerVariant: "tax",
        label: "GmbH vs. Private",
        description: "Tax comparison for corporate vs. personal ownership",
        icon: Scale,
        advanced: true,
      },
      {
        tab: "speculation-tax",
        disclaimerVariant: "tax",
        label: "Exit Tax",
        description:
          "Spekulationssteuer (Speculation Tax) on property sale within 10 years",
        icon: TrendingDown,
        advanced: true,
      },
      {
        tab: "tax-guide",
        disclaimerVariant: "tax",
        label: "Cross-Border Tax",
        description: "Double taxation treaty guidance for non-residents",
        icon: Globe,
        advanced: true,
      },
      {
        tab: "grundsteuer",
        disclaimerVariant: "tax",
        label: "Property Tax",
        description:
          "Annual Grundsteuer (Property Tax) estimate for any German property",
        icon: Home,
        advanced: true,
      },
    ],
  },
  {
    id: "landlord",
    label: "Landlord & Compliance",
    items: [
      {
        tab: "tenant-trap",
        disclaimerVariant: "combined",
        label: "Tenant Risk",
        description: "Identify red flags in rental applications",
        icon: ShieldAlert,
        advanced: true,
      },
      {
        tab: "geg-retrofit",
        disclaimerVariant: "combined",
        label: "Energy Retrofit",
        description: "GEG compliance cost estimate and savings projection",
        icon: Zap,
        advanced: true,
      },
    ],
  },
]

/** Categories with flag-hidden calculators removed; empty ones are dropped. */
const CATEGORIES: ICategory[] = ALL_CATEGORIES.map((category) => ({
  ...category,
  items: category.items.filter(
    (item) => !item.advanced || FEATURES.advancedCalculators,
  ),
})).filter((category) => category.items.length > 0)

/** Filter pills only help once there are more than a couple of sections. */
const SHOW_CATEGORY_FILTER = CATEGORIES.length > 2

/** Flat lookup of visible calculators: tab value → item metadata */
const ITEM_MAP: Record<string, ICalculatorItem> = Object.fromEntries(
  CATEGORIES.flatMap((cat) => cat.items.map((item) => [item.tab, item])),
)

/******************************************************************************
                              Components
******************************************************************************/

interface ICalculatorGridProps {
  onSelect: (tab: string) => void
  /** Card to focus on mount (keyboard users returning from a calculator). */
  focusTab?: string
}

/** Grouped card grid — landing view when no calculator is selected */
function CalculatorGrid({
  onSelect,
  focusTab,
}: Readonly<ICalculatorGridProps>) {
  const [activeFilter, setActiveFilter] = useState<string | null>(null)
  const gridRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!focusTab) return
    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-calculator-tab="${focusTab}"]`)
      ?.focus()
  }, [focusTab])

  const visibleCategories =
    activeFilter == null
      ? CATEGORIES
      : CATEGORIES.filter((c) => c.id === activeFilter)

  return (
    <div ref={gridRef} className="space-y-6">
      {/* Category filter pills */}
      {SHOW_CATEGORY_FILTER && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveFilter(null)}
            aria-pressed={activeFilter == null}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              activeFilter == null
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
            }`}
          >
            All
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() =>
                setActiveFilter(activeFilter === cat.id ? null : cat.id)
              }
              aria-pressed={activeFilter === cat.id}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                activeFilter === cat.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {/* Calculator cards grouped by category */}
      <div className="space-y-8">
        {visibleCategories.map((category) => (
          <div key={category.id}>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {category.label}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {category.items.map((item) => {
                const Icon = item.icon
                return (
                  <Card
                    key={item.tab}
                    className="relative border transition-shadow has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 hover:border-primary/40 hover:shadow-md"
                  >
                    <CardContent className="flex items-start gap-3 p-4">
                      <div className="mt-0.5 shrink-0 rounded-md bg-primary/10 p-2">
                        <Icon
                          aria-hidden="true"
                          className="h-4 w-4 text-primary"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-sm font-medium leading-snug">
                            {/* Stretched button: the whole card is clickable */}
                            <button
                              type="button"
                              data-calculator-tab={item.tab}
                              onClick={() => onSelect(item.tab)}
                              aria-describedby={`calculator-desc-${item.tab}`}
                              className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none"
                            >
                              {item.label}
                            </button>
                          </p>
                          <ChevronRight
                            aria-hidden="true"
                            className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                          />
                        </div>
                        <p
                          id={`calculator-desc-${item.tab}`}
                          className="mt-0.5 text-xs leading-snug text-muted-foreground"
                        >
                          {item.description}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

interface IActiveCalculatorProps {
  tab: string
  purchasePrice?: number
  /** Two-letter state code to prefill the costs calculator. */
  state?: string
  onBack: () => void
  /** Move focus to the back button on mount (opened from the grid). */
  autoFocusBack?: boolean
}

/** Tabs that open the property evaluation. */
const EVALUATION_TABS = new Set(["roi", "property-evaluation"])

/** Renders the selected calculator with a back-to-grid breadcrumb */
function ActiveCalculator({
  tab,
  purchasePrice,
  state,
  onBack,
  autoFocusBack = false,
}: Readonly<IActiveCalculatorProps>) {
  const item = ITEM_MAP[tab]
  const backRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (autoFocusBack) backRef.current?.focus()
  }, [autoFocusBack])

  const calculator = (() => {
    switch (tab) {
      case "costs":
        return (
          <HiddenCostsCalculator
            initialValues={
              purchasePrice || state
                ? { propertyPrice: purchasePrice, state }
                : undefined
            }
          />
        )
      case "compare":
        return <StateComparison />
      // "roi" was merged into "property-evaluation" — redirect gracefully
      case "roi":
      case "property-evaluation":
        return (
          <PropertyEvaluationCalculator
            initialPurchasePrice={purchasePrice}
            headingLevel={2}
          />
        )
      case "ownership":
        return <OwnershipComparison />
      case "mortgage":
        return <MortgageAmortisation />
      case "cities":
        return <CityComparison />
      case "tax-guide":
        return <CrossBorderTaxGuide />
      // "financing" was merged into "eligibility" — redirect gracefully
      case "financing":
      case "eligibility":
        return <MortgageEligibilityChecker />
      // "rent-estimate" and "rent-ceiling" were merged into "rent-analyser"
      case "rent-estimate":
      case "rent-ceiling":
      case "rent-analyser":
        return <RentAnalyser />
      case "speculation-tax":
        return <SpeculationTaxCalculator />
      case "grundsteuer":
        return <GrundsteuerCalculator />
      case "afa":
        return <AfaCalculator />
      case "tenant-trap":
        return <TenantTrapCalculator />
      case "geg-retrofit":
        return <GegRetrofitCalculator />
      default:
        return null
    }
  })()

  if (!calculator) return null

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button
          ref={backRef}
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="-ml-1 gap-1.5"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          All Calculators
        </Button>
        {item && (
          <span className="text-sm text-muted-foreground">/ {item.label}</span>
        )}
      </div>
      {calculator}
      {/* The evaluation renders its own disclaimer above its mobile bar. */}
      {!EVALUATION_TABS.has(tab) && (
        <LegalDisclaimer variant={item?.disclaimerVariant ?? "combined"} />
      )}
    </div>
  )
}

/** Resolve legacy tab aliases to their canonical tab values. */
const TAB_ALIASES: Record<string, string> = {
  roi: "property-evaluation",
  financing: "eligibility",
  "rent-estimate": "rent-analyser",
  "rent-ceiling": "rent-analyser",
  "hidden-costs": "costs",
  amortisation: "mortgage",
}

/** Default component. Calculators page with grouped card grid navigation. */
function CalculatorsPage() {
  const { tab, purchasePrice, state } = Route.useSearch()
  const navigate = useNavigate()

  // Resolve legacy aliases so old deep-links still open the right calculator
  const resolvedTab = tab ? (TAB_ALIASES[tab] ?? tab) : undefined
  const isKnownTab =
    resolvedTab !== undefined && ITEM_MAP[resolvedTab] !== undefined
  // Last calculator opened from the grid, for focus management
  const [lastOpened, setLastOpened] = useState<string>()

  // Drop a hidden or unknown ?tab= so reloads and shared links stay clean
  useEffect(() => {
    if (tab && !isKnownTab) {
      navigate({
        to: "/calculators",
        search: (prev) => ({ ...prev, tab: undefined }),
        replace: true,
      })
    }
  }, [tab, isKnownTab, navigate])

  const handleSelect = (value: string) => {
    setLastOpened(value)
    navigate({
      to: "/calculators",
      search: (prev) => ({ ...prev, tab: value }),
    })
  }

  const handleBack = () => {
    navigate({
      to: "/calculators",
      search: (prev) => ({ ...prev, tab: undefined }),
    })
  }

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Calculator className="h-6 w-6" />
          Financial Calculators
        </h1>
        <p className="text-muted-foreground">
          Plan your property investment with our financial tools
        </p>
      </div>

      {isKnownTab ? (
        <ActiveCalculator
          tab={resolvedTab}
          purchasePrice={purchasePrice}
          state={state}
          onBack={handleBack}
          autoFocusBack={lastOpened === resolvedTab}
        />
      ) : (
        <CalculatorGrid onSelect={handleSelect} focusTab={lastOpened} />
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default CalculatorsPage
