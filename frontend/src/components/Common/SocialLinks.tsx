/**
 * Social Links
 * HeimPath's own profiles (marketing.json `social`) as small teal line icons
 * for the public footer. Only networks with a URL are shown; with none, the
 * group renders nothing. TikTok and X have no lucide icon and show their name.
 */

import { Instagram, Linkedin, type LucideIcon, Youtube } from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  SOCIAL_LINKS,
  type SocialNetwork,
  socialProfiles,
} from "@/common/constants/marketing"
import { cn } from "@/common/utils"

/******************************************************************************
                              Constants
******************************************************************************/

/** Line icon per network, or the name shown as text. */
const NETWORK_MARK: Record<SocialNetwork, LucideIcon | string> = {
  linkedin: Linkedin,
  youtube: Youtube,
  instagram: Instagram,
  tiktok: "TikTok",
  x: "X",
}

const LINK_CLASS =
  "inline-flex h-8 min-w-8 items-center justify-center rounded-md px-1 text-primary transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

/******************************************************************************
                              Components
******************************************************************************/

interface ISocialLinksProps {
  /** Defaults to marketing.json (social). */
  links?: Readonly<Record<SocialNetwork, string>>
  className?: string
}

/** Default component. Links to HeimPath's social profiles. */
function SocialLinks(props: Readonly<ISocialLinksProps>) {
  const { links = SOCIAL_LINKS, className } = props
  const { t } = useTranslation("landing")
  const profiles = socialProfiles(links)
  if (profiles.length === 0) return null

  return (
    <ul
      aria-label={t("footer.social.label")}
      className={cn("flex flex-wrap items-center gap-1", className)}
      data-testid="social-links"
    >
      {profiles.map(({ network, url }) => {
        const Mark = NETWORK_MARK[network]
        return (
          <li key={network}>
            <a
              href={url}
              target="_blank"
              rel="me noopener noreferrer"
              aria-label={t(`footer.social.${network}`)}
              className={LINK_CLASS}
            >
              {typeof Mark === "string" ? (
                <span aria-hidden="true" className="text-sm font-medium">
                  {Mark}
                </span>
              ) : (
                <Mark aria-hidden="true" className="h-5 w-5" />
              )}
            </a>
          </li>
        )
      })}
    </ul>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SocialLinks }
