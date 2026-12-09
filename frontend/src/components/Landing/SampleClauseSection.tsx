import { Link } from "@tanstack/react-router"
import { AlertTriangle, FileText, Languages } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { type ISampleClause, sampleClause } from "@/data/sampleClause"
import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Constants
******************************************************************************/

/**
 * TODO(founder): add the real founder story here (why HeimPath was built).
 * Leave empty until real copy is supplied — an empty string renders nothing.
 */
const FOUNDER_STORY = ""

const TAB_CLASS = "px-3 text-xs sm:text-sm"

/******************************************************************************
                              Components
******************************************************************************/

/** Risk explanation panel for the sample clause. */
function RiskPanel(props: { clause: ISampleClause }) {
  const { clause } = props

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg border border-amber-300/60 bg-amber-50 p-4 text-amber-900 dark:border-amber-700/40 dark:bg-amber-950/20 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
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
function SampleClauseCard(props: { clause: ISampleClause }) {
  const { clause } = props

  return (
    <div className="rounded-xl border bg-card p-6 shadow-sm">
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

      <p className="mt-6 border-t pt-4 text-xs text-muted-foreground">
        Example of common contract wording. General information only — not legal
        advice and no substitute for a Notar or Rechtsanwalt.
      </p>
    </div>
  )
}

/** Founder story block — renders nothing until real copy is provided. */
function FounderStory(props: { story: string }) {
  if (!props.story) return null

  return (
    <AnimateIn>
      <blockquote className="mx-auto mt-12 max-w-2xl border-l-4 border-primary/40 pl-6 text-base leading-relaxed text-muted-foreground">
        {props.story}
      </blockquote>
    </AnimateIn>
  )
}

/** Landing section previewing the contract explainer with a sample clause. */
function SampleClauseSection() {
  return (
    <section className="py-20 md:py-28" id="sample-clause">
      <div className="mx-auto max-w-4xl px-4 md:px-6">
        <AnimateIn>
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className="text-3xl font-extrabold tracking-tight text-balance md:text-5xl">
              See It in Action
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              A typical clause from a German purchase contract, translated and
              explained the way HeimPath explains yours.
            </p>
          </div>
        </AnimateIn>

        <AnimateIn>
          <SampleClauseCard clause={sampleClause} />
        </AnimateIn>

        <div className="mt-8 text-center">
          <Button asChild>
            <Link to="/signup">Explain my contract</Link>
          </Button>
        </div>

        <FounderStory story={FOUNDER_STORY} />
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SampleClauseSection }
