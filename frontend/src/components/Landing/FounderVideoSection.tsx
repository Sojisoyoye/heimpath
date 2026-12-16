import { useTranslation } from "react-i18next"

import { FOUNDER_VIDEO, type IFounderVideo } from "@/common/constants/marketing"
import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Types
******************************************************************************/

interface IFounderVideoSectionProps {
  /** Defaults to marketing.json (founderVideo). */
  video?: Readonly<IFounderVideo>
}

/******************************************************************************
                              Constants
******************************************************************************/

const HEADING_ID = "founder-video-heading"
const TEXT_ID = "founder-video-text"

/******************************************************************************
                              Components
******************************************************************************/

/**
 * "Why I built HeimPath": the founder's self-hosted video. Nothing loads
 * until play (preload="none"), nothing plays on its own. Captions in the
 * page language when marketing.json has a WebVTT URL for it. Renders nothing
 * while `src` or every captions URL is empty (captions are required).
 */
function FounderVideoSection(props: Readonly<IFounderVideoSectionProps>) {
  const { video = FOUNDER_VIDEO } = props
  const { t, i18n } = useTranslation("landing")

  const src = video.src.trim()
  const lang = i18n.language === "de" ? "de" : "en"
  const other = lang === "de" ? "en" : "de"
  // Captions are required: use the page language, else the other one.
  const ownCaptions = video.captions[lang].trim()
  const captions = ownCaptions || video.captions[other].trim()
  const captionsLang = ownCaptions ? lang : other
  if (!src || !captions) return null

  const poster = video.poster.trim()
  // Captions from another origin (R2) load only with CORS.
  const crossOrigin = /^https?:\/\//.test(captions) ? "anonymous" : undefined

  return (
    <section
      id="founder-video"
      aria-labelledby={HEADING_ID}
      className="py-20 md:py-28"
      data-testid="founder-video"
    >
      <div className="mx-auto max-w-4xl px-4 md:px-6">
        <AnimateIn>
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <h2
              id={HEADING_ID}
              className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl"
            >
              {t("founderVideo.heading")}
            </h2>
            <p id={TEXT_ID} className="mt-4 text-lg text-muted-foreground">
              {t("founderVideo.text")}
            </p>
          </div>
        </AnimateIn>

        <AnimateIn>
          <div className="overflow-hidden rounded-lg border bg-card">
            <video
              // Remount so the captions track follows a language switch.
              key={lang}
              className="aspect-video w-full bg-muted"
              controls
              preload="none"
              playsInline
              poster={poster || undefined}
              crossOrigin={crossOrigin}
              aria-labelledby={HEADING_ID}
              aria-describedby={TEXT_ID}
            >
              <source src={src} type="video/mp4" />
              <track
                kind="captions"
                src={captions}
                srcLang={captionsLang}
                label={t("founderVideo.captionsLabel")}
                default
              />
              <p className="p-6 text-sm text-muted-foreground">
                {t("founderVideo.fallback")}{" "}
                <a
                  href={src}
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  {t("founderVideo.download")}
                </a>
              </p>
            </video>
          </div>
        </AnimateIn>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FounderVideoSection }
