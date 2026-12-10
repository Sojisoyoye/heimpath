/**
 * Guide Cards
 * Renders a step guide's reading sections from the `stepGuides` namespace, so
 * each guide is copy in the locale files plus its links, not repeated JSX.
 */

import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import type { Resources } from "@/i18n/resources"
import type { IGuidanceItem } from "./GuidanceCard"
import { GuidanceCard } from "./GuidanceCard"
import { useShowGuideActions } from "./GuideActionsContext"
import { PlatformLinksGrid } from "./PlatformLinksGrid"

/******************************************************************************
                              Types
******************************************************************************/

type StepGuides = Resources["stepGuides"]

/** Top-level `stepGuides` entries that hold a list of cards. */
type GuideKey = {
  [K in keyof StepGuides]: StepGuides[K] extends { cards: unknown } ? K : never
}[keyof StepGuides]

/** Card keys of one guide, in locale-file order. */
type CardKey<G extends GuideKey> = StepGuides[G] extends { cards: infer C }
  ? keyof C & string
  : never

type PortalKey = keyof StepGuides["portals"]

/** One card's copy as stored in the locale file. */
interface IGuideCardCopy {
  title: string
  description: string
  items: Record<string, IGuidanceItem>
  tip?: string
  /** Tip shown only where the guide's tools (uploads, links) are available. */
  actionTip?: string
  ctaLabel?: string
}

/** Where a card's CTA leads; the label comes from the card's copy. */
interface IGuideCta {
  href: string
  search?: Record<string, string>
}

interface IProps<G extends GuideKey> {
  guide: G
  /** CTA targets by card; cards without one show no CTA. */
  ctas?: Partial<Record<CardKey<G>, IGuideCta>>
  /** Render only these cards (default: all, in locale-file order). */
  only?: readonly CardKey<G>[]
  /** Extra content after the cards (banners, uploads, disclaimers). */
  children?: ReactNode
}

/******************************************************************************
                              Constants
******************************************************************************/

const PORTALS: Record<PortalKey, { name: string; url: string; id: string }> = {
  immoscout24: {
    name: "ImmoScout24",
    url: "https://www.immobilienscout24.de",
    id: "immoscout24",
  },
  immowelt: {
    name: "Immowelt",
    url: "https://www.immowelt.de",
    id: "immowelt",
  },
  kleinanzeigen: {
    name: "Kleinanzeigen",
    url: "https://www.kleinanzeigen.de",
    id: "kleinanzeigen",
  },
  immonet: {
    name: "Immonet",
    url: "https://www.immonet.de",
    id: "immonet",
  },
  wgGesucht: {
    name: "WG-Gesucht",
    url: "https://www.wg-gesucht.de",
    id: "wg-gesucht",
  },
}

/** CTA targets shared by several guides. */
const GUIDE_CTAS = {
  costCalculator: { href: "/calculators", search: { tab: "costs" } },
  financingCalculator: { href: "/calculators", search: { tab: "financing" } },
  mortgageCalculator: { href: "/calculators", search: { tab: "mortgage" } },
  lawyer: { href: "/professionals", search: { type: "lawyer" } },
  notary: { href: "/professionals", search: { type: "notary" } },
  taxAdvisor: { href: "/professionals", search: { type: "tax_advisor" } },
} as const satisfies Record<string, IGuideCta>

/******************************************************************************
                              Components
******************************************************************************/

/** The cards of one step guide, in the current language. */
function GuideCards<G extends GuideKey>(props: Readonly<IProps<G>>) {
  const { guide, ctas, only, children } = props
  const { t } = useTranslation("stepGuides")
  const showActions = useShowGuideActions()
  const cardsKey: `${GuideKey}.cards` = `${guide}.cards`
  const cards = t(cardsKey, { returnObjects: true }) as Record<
    CardKey<G>,
    IGuideCardCopy
  >
  const keys = only ?? (Object.keys(cards) as CardKey<G>[])

  return (
    <div className="space-y-4">
      {keys.map((key) => {
        const card = cards[key]
        const cta: IGuideCta | undefined = ctas?.[key]
        return (
          <GuidanceCard
            key={key}
            title={card.title}
            description={card.description}
            items={Object.values(card.items)}
            tip={card.tip ?? (showActions ? card.actionTip : undefined)}
            ctaLabel={card.ctaLabel}
            ctaHref={cta?.href}
            ctaSearch={cta?.search}
          />
        )
      })}
      {children}
    </div>
  )
}

/** Labelled grid of property portals with translated descriptions. */
function SearchPortals(props: Readonly<{ portals: readonly PortalKey[] }>) {
  const { t } = useTranslation("stepGuides")
  const platforms = props.portals.map((key) => ({
    name: PORTALS[key].name,
    url: PORTALS[key].url,
    analyticsId: PORTALS[key].id,
    description: t(`portals.${key}`),
  }))

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-muted-foreground">
        {t("searchPortals")}
      </p>
      <PlatformLinksGrid platforms={platforms} />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { GUIDE_CTAS, GuideCards, SearchPortals }
export type { GuideKey, IGuideCta }
