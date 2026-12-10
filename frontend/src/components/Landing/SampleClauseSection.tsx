import { Link } from "@tanstack/react-router"
import { AlertTriangle, FileText, Languages } from "lucide-react"
import { useTranslation } from "react-i18next"
import { FEATURES } from "@/common/constants/features"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { type ISampleClause, sampleClause } from "@/data/sampleClause"
import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Types
******************************************************************************/

interface IClauseProps {
  clause: ISampleClause
}

/******************************************************************************
                              Constants
******************************************************************************/

const TAB_CLASS = "px-3 text-xs sm:text-sm"

/******************************************************************************
                              Components
******************************************************************************/

/** Risk explanation panel for the sample clause. */
function RiskPanel(props: Readonly<IClauseProps>) {
  const { clause } = props

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg border p-4 text-foreground">
        <AlertTriangle
          aria-hidden="true"
          className="mt-0.5 h-5 w-5 shrink-0 text-primary"
        />
        <p className="text-sm leading-relaxed">{clause.riskSummary}</p>
      </div>
      <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
        {clause.riskPoints.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </div>
  )
}

/** Interactive German → English → risk preview of a single clause. */
function SampleClauseCard(props: Readonly<IClauseProps>) {
  const { clause } = props

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{clause.title}</p>
          <p className="text-xs text-muted-foreground">{clause.reference}</p>
        </div>
        <Badge variant="outline">Sample clause</Badge>
      </div>

      <Tabs defaultValue="german">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="german" className={TAB_CLASS}>
            <FileText /> German original
          </TabsTrigger>
          <TabsTrigger value="english" className={TAB_CLASS}>
            <Languages /> Plain English
          </TabsTrigger>
          <TabsTrigger value="risk" className={TAB_CLASS}>
            <AlertTriangle /> What it means
          </TabsTrigger>
        </TabsList>
        <TabsContent value="german" className="pt-4">
          <p lang="de" className="text-sm leading-relaxed italic">
            {clause.german}
          </p>
        </TabsContent>
        <TabsContent value="english" className="pt-4">
          <p className="text-sm leading-relaxed">{clause.english}</p>
        </TabsContent>
        <TabsContent value="risk" className="pt-4">
          <RiskPanel clause={clause} />
        </TabsContent>
      </Tabs>

      <LegalDisclaimer variant="legal" layout="compact" className="mt-6" />
    </div>
  )
}

/** Landing section previewing the contract explainer with a sample clause.
 * Hidden while the contract explainer is switched off (no hidden features),
 * and on the German page: it translates German contracts into English. */
function SampleClauseSection() {
  const { i18n } = useTranslation()
  if (!FEATURES.contractExplainer || i18n.language === "de") return null

  return (
    <section className="py-20 md:py-28" id="sample-clause">
      <div className="mx-auto max-w-4xl px-4 md:px-6">
        <AnimateIn>
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl">
              See it in action
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              A typical clause from a German purchase contract, translated into
              plain English.
            </p>
          </div>
        </AnimateIn>

        <AnimateIn>
          <SampleClauseCard clause={sampleClause} />
        </AnimateIn>

        {/* Secondary text link: the page's primary CTA is the free check. */}
        <div className="mt-8 text-center">
          <Link
            to="/signup"
            className="text-sm rounded-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Explain my contract
          </Link>
        </div>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SampleClauseSection }
