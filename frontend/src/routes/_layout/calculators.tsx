/**
 * Calculators Page
 * Financial calculators for property investment
 */

import { createFileRoute, useNavigate } from "@tanstack/react-router"
import {
  ArrowUpDown,
  Building2,
  CalendarClock,
  ClipboardList,
  Euro,
  Globe,
  Home,
  type LucideIcon,
  MapPin,
  Scale,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  Zap,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { GERMAN_STATES } from "@/common/constants"
import { FEATURES } from "@/common/constants/features"
import type { LegalDisclaimerVariant } from "@/common/constants/legalDisclaimer"
import { safeRedirectPath } from "@/common/utils/safeRedirect"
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
import { CalculatorBreadcrumb } from "@/components/Calculators/common/CalculatorBreadcrumb"
import {
  CalculatorLayout,
  type CalculatorWidth,
} from "@/components/Calculators/common/CalculatorLayout"
import { SavedRoiEvaluation } from "@/components/Calculators/PropertyEvaluationCalculator/SavedRoiEvaluation"
import { FilterPill } from "@/components/Common/FilterPill"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { NavCard } from "@/components/Common/NavCard"
import { i18next } from "@/i18n"
import type { Resources } from "@/i18n/resources"

/******************************************************************************
                              Route
******************************************************************************/

const STATE_CODES = new Set<string>(GERMAN_STATES.map((s) => s.code))

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const Route = createFileRoute("/_layout/calculators")({
  component: CalculatorsPage,
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    tab?: string
    purchasePrice?: number
    state?: string
    from?: string
    saved?: string
  } => ({
    tab: (search.tab as string) || undefined,
    // A saved calculation to open, e.g. from its "saved" notification.
    saved:
      typeof search.saved === "string" && UUID_PATTERN.test(search.saved)
        ? search.saved
        : undefined,
    // Page that opened the calculator (e.g. the evaluation), for "Back".
    from: safeRedirectPath(search.from),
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
    meta: [{ title: `${i18next.t("calculators:hub.pageTitle")} - HeimPath` }],
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

/** Calculator tabs with a card on the hub; label and description are in calculators.json. */
type HubTab = keyof Resources["calculators"]["hub"]["items"]
/** Tabs with one sentence under the calculator's title (hub.intros). */
type IntroTab = keyof Resources["calculators"]["hub"]["intros"]
type CategoryId = keyof Resources["calculators"]["hub"]["categories"]

interface ICalculatorItem {
  tab: HubTab
  /** One sentence under the calculator's title, in the customer's words. */
  hasIntro?: true
  icon: LucideIcon
  /** RDG/StBerG disclaimer flavour shown below this calculator's results. */
  disclaimerVariant: LegalDisclaimerVariant
  /** Beyond the MVP set — shown only with `FEATURES.advancedCalculators`. */
  advanced?: true
}

interface ICategory {
  id: CategoryId
  items: ICalculatorItem[]
}

const ALL_CATEGORIES: ICategory[] = [
  {
    id: "buying",
    items: [
      {
        tab: "costs",
        hasIntro: true,
        disclaimerVariant: "tax",
        icon: Euro,
      },
      {
        tab: "property-evaluation",
        disclaimerVariant: "tax",
        icon: ClipboardList,
      },
      {
        tab: "compare",
        disclaimerVariant: "tax",
        icon: ArrowUpDown,
        advanced: true,
      },
      {
        tab: "cities",
        disclaimerVariant: "financial",
        icon: Building2,
        advanced: true,
      },
      {
        tab: "afa",
        disclaimerVariant: "tax",
        icon: TrendingDown,
        advanced: true,
      },
    ],
  },
  {
    id: "financing",
    items: [
      {
        tab: "eligibility",
        hasIntro: true,
        disclaimerVariant: "financial",
        icon: ShieldCheck,
      },
      {
        tab: "mortgage",
        hasIntro: true,
        disclaimerVariant: "financial",
        icon: CalendarClock,
      },
      {
        tab: "rent-analyser",
        hasIntro: true,
        disclaimerVariant: "combined",
        icon: MapPin,
      },
    ],
  },
  {
    id: "tax",
    items: [
      {
        tab: "ownership",
        disclaimerVariant: "tax",
        icon: Scale,
        advanced: true,
      },
      {
        tab: "speculation-tax",
        disclaimerVariant: "tax",
        icon: TrendingDown,
        advanced: true,
      },
      {
        tab: "tax-guide",
        disclaimerVariant: "tax",
        icon: Globe,
        advanced: true,
      },
      {
        tab: "grundsteuer",
        disclaimerVariant: "tax",
        icon: Home,
        advanced: true,
      },
    ],
  },
  {
    id: "landlord",
    items: [
      {
        tab: "tenant-trap",
        disclaimerVariant: "combined",
        icon: ShieldAlert,
        advanced: true,
      },
      {
        tab: "geg-retrofit",
        disclaimerVariant: "combined",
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
  const { t } = useTranslation("calculators")
  const [activeFilter, setActiveFilter] = useState<string | null>(null)
  const gridRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!focusTab) return
    gridRef.current
      ?.querySelector<HTMLButtonElement>(
        `[data-testid="calculator-card-${focusTab}"] [data-slot="navcard-action"]`,
      )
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
          <FilterPill
            selected={activeFilter == null}
            onClick={() => setActiveFilter(null)}
          >
            {t("hub.all")}
          </FilterPill>
          {CATEGORIES.map((cat) => (
            <FilterPill
              key={cat.id}
              selected={activeFilter === cat.id}
              onClick={() =>
                setActiveFilter(activeFilter === cat.id ? null : cat.id)
              }
            >
              {t(`hub.categories.${cat.id}`)}
            </FilterPill>
          ))}
        </div>
      )}

      {/* Calculator cards grouped by category */}
      <div className="space-y-8">
        {visibleCategories.map((category) => (
          <div key={category.id}>
            <h2 className="mb-3 text-sm font-medium text-muted-foreground">
              {t(`hub.categories.${category.id}`)}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {category.items.map((item) => (
                <NavCard
                  key={item.tab}
                  title={t(`hub.items.${item.tab}.label`)}
                  description={t(`hub.items.${item.tab}.description`)}
                  icon={item.icon}
                  onClick={() => onSelect(item.tab)}
                  data-testid={`calculator-card-${item.tab}`}
                />
              ))}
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
  /** Page that opened this calculator; the breadcrumb leads back to it. */
  from?: string
  /** Move focus to the breadcrumb on mount (opened from the grid). */
  autoFocusBack?: boolean
  /** Saved calculation to open (?saved=<id>). */
  savedId?: string
  /** The saved id is an ROI calculation (the legacy ?tab=roi). */
  savedIsRoi?: boolean
}

/** Tabs that open the property evaluation. */
const EVALUATION_TABS = new Set(["roi", "property-evaluation"])

/** Renders the selected calculator in the shared calculator layout */
function ActiveCalculator({
  tab,
  purchasePrice,
  state,
  from,
  autoFocusBack = false,
  savedId,
  savedIsRoi = false,
}: Readonly<IActiveCalculatorProps>) {
  const { t } = useTranslation("calculators")
  const item = ITEM_MAP[tab]
  const label = item ? t(`hub.items.${item.tab}.label`) : undefined
  const intro =
    item &&
    (item.hasIntro
      ? t(`hub.intros.${item.tab as IntroTab}`)
      : t(`hub.items.${item.tab}.description`))
  const backRef = useRef<HTMLAnchorElement>(null)
  // The evaluation's result is wider than its inputs.
  const [evaluationStep, setEvaluationStep] = useState<"inputs" | "result">(
    "inputs",
  )

  useEffect(() => {
    if (autoFocusBack) backRef.current?.focus()
  }, [autoFocusBack])

  const calculator = (() => {
    switch (tab) {
      case "costs":
        return (
          <HiddenCostsCalculator
            savedId={savedId}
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
        if (savedId && savedIsRoi) {
          return (
            <SavedRoiEvaluation
              savedId={savedId}
              initialPurchasePrice={purchasePrice}
              onStepChange={setEvaluationStep}
            />
          )
        }
        return (
          <PropertyEvaluationCalculator
            initialPurchasePrice={purchasePrice}
            onStepChange={setEvaluationStep}
          />
        )
      case "ownership":
        return <OwnershipComparison savedId={savedId} />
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

  const isEvaluation = EVALUATION_TABS.has(tab)
  // The flag-only calculators keep their wide two-column layouts.
  let width: CalculatorWidth = "default"
  if (item?.advanced) width = "full"
  else if (isEvaluation && evaluationStep === "result") width = "wide"

  return (
    <CalculatorLayout
      breadcrumb={
        item && (
          <CalculatorBreadcrumb
            current={label ?? ""}
            rootRef={backRef}
            back={
              from ? { label: t("hub.backToProperty"), href: from } : undefined
            }
          />
        )
      }
      // The evaluation has its own title ("Check an apartment", then the verdict).
      title={isEvaluation ? undefined : label}
      description={isEvaluation ? undefined : intro}
      width={width}
      footer={
        // The evaluation renders its own disclaimer above its mobile bar.
        !isEvaluation && (
          <LegalDisclaimer variant={item?.disclaimerVariant ?? "combined"} />
        )
      }
    >
      {calculator}
    </CalculatorLayout>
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
  const { t } = useTranslation("calculators")
  const { tab, purchasePrice, state, from, saved } = Route.useSearch()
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
        search: (prev) => ({ ...prev, tab: undefined, saved: undefined }),
        replace: true,
      })
    }
  }, [tab, isKnownTab, navigate])

  const handleSelect = (value: string) => {
    setLastOpened(value)
    navigate({
      to: "/calculators",
      search: (prev) => ({
        ...prev,
        tab: value,
        from: undefined,
        saved: undefined,
      }),
    })
  }

  if (isKnownTab) {
    return (
      <div className="min-w-0">
        <ActiveCalculator
          // Each calculator starts fresh, with its own layout width.
          key={resolvedTab}
          tab={resolvedTab}
          purchasePrice={purchasePrice}
          state={state}
          from={from}
          autoFocusBack={lastOpened === resolvedTab}
          savedId={saved}
          savedIsRoi={tab === "roi"}
        />
      </div>
    )
  }

  return (
    <div className="min-w-0 space-y-8">
      <header>
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] sm:text-[32px]">
          {t("hub.pageTitle")}
        </h1>
        <p className="mt-1 text-muted-foreground">{t("hub.intro")}</p>
      </header>
      <CalculatorGrid onSelect={handleSelect} focusTab={lastOpened} />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default CalculatorsPage
