/**
 * Shared Head
 * Head tags of a shared result page: a generic title (never the saved name,
 * which may hold an address) and the share image. Pages with a dynamic image
 * point og:image at the backend's PNG for that share id; the rest use the
 * generic static image. noindex comes from the /shared layout.
 *
 * Shared pages are client-rendered, so these tags exist only after the app
 * has run. Link-preview crawlers that do not run JavaScript (WhatsApp,
 * LinkedIn, Slack, Facebook) read the static index.html tags instead.
 */

import { seoMeta } from "@/common/seo"
import {
  buildShareOgImageUrl,
  type OgImageShareKind,
} from "@/common/utils/shareLinks"

/******************************************************************************
                              Types
******************************************************************************/

interface ISharedHeadOptions {
  title: string
  description: string
  /** Dynamic share image; omit for the generic static image. */
  image?: { kind: OgImageShareKind; shareId: string; alt: string }
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Title, description and Open Graph tags of a shared result page. */
export function sharedResultHead(options: ISharedHeadOptions) {
  const { title, description, image } = options
  const ogImage = image
    ? buildShareOgImageUrl(image.kind, image.shareId)
    : undefined
  return seoMeta({
    title,
    description,
    ogImage,
    ogImageAlt: ogImage ? image?.alt : undefined,
  })
}
