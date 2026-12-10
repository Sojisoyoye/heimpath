/**
 * Journey Generating Component
 * Post-wizard screen showing generation animation and completion summary
 */

import { Check, Sparkles } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { JOURNEY_PHASES } from "@/common/constants"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import type { JourneyPhase, JourneyPublic } from "@/models/journey"
import { ProgressBar } from "./ProgressBar"

interface IProps {
  journey: JourneyPublic
  phase: "generating" | "complete"
  onViewJourney: () => void
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Keys of the cycling subtitles in plan.json (generating.messages.*). */
const SUBTITLE_MESSAGES = ["analyzing", "personalizing", "preparing"] as const

const SUBTITLE_INTERVAL_MS = 700

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Post-wizard generation and completion screen. */
function JourneyGenerating(props: IProps) {
  const { journey, phase, onViewJourney } = props
  const { t } = useTranslation("plan")
  const [subtitleIndex, setSubtitleIndex] = useState(0)
  const [progress, setProgress] = useState(0)

  // Cycle subtitle messages during generating phase
  useEffect(() => {
    if (phase !== "generating") return
    const interval = setInterval(() => {
      setSubtitleIndex((prev) => (prev + 1) % SUBTITLE_MESSAGES.length)
    }, SUBTITLE_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [phase])

  // Animate progress bar during generating phase
  useEffect(() => {
    if (phase !== "generating") {
      setProgress(100)
      return
    }
    const interval = setInterval(() => {
      setProgress((prev) => Math.min(prev + 5, 90))
    }, 100)
    return () => clearInterval(interval)
  }, [phase])

  // Count steps per phase
  const phaseCounts = useMemo(() => {
    const counts: Record<JourneyPhase, number> = {
      research: 0,
      preparation: 0,
      buying: 0,
      closing: 0,
      ownership: 0,
      rental_setup: 0,
      rental_search: 0,
      rental_application: 0,
      rental_contract: 0,
      rental_move_in: 0,
    }
    for (const step of journey.steps) {
      counts[step.phase]++
    }
    return counts
  }, [journey.steps])

  if (phase === "generating") {
    return (
      <div className="flex flex-col items-center justify-center space-y-6 py-16">
        <Sparkles className="h-5 w-5 text-primary animate-pulse" />
        <div className="space-y-2 text-center">
          <h2 className="text-2xl font-bold">{t("generating.title")}</h2>
          <p className="text-muted-foreground">
            {t(`generating.messages.${SUBTITLE_MESSAGES[subtitleIndex]}`)}
          </p>
        </div>
        <ProgressBar value={progress} size="sm" className="max-w-xs" />
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center space-y-6 py-16">
      <Check className="h-5 w-5 text-primary" />
      <div className="space-y-2 text-center">
        <h2 className="text-2xl font-bold">{t("generating.ready")}</h2>
        <p className="text-muted-foreground">
          {t("generating.guide", { steps: journey.steps.length })}
        </p>
      </div>

      <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
        {JOURNEY_PHASES.filter(({ key }) => phaseCounts[key] > 0).map(
          ({ key }) => (
            <Card key={key} className="text-center">
              <CardContent className="p-4">
                <p className="text-2xl font-bold">{phaseCounts[key]}</p>
                <p className="text-xs text-muted-foreground">
                  {t(`phases.${key}`)}
                </p>
              </CardContent>
            </Card>
          ),
        )}
      </div>

      <Button size="lg" onClick={onViewJourney}>
        {t("generating.view")}
      </Button>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { JourneyGenerating }
