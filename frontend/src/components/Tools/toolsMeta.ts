/**
 * SEO meta helper for tools pages.
 * Wraps the central seoMeta utility with the tool's static share image.
 */

import { type OgImageKey, seoMeta } from "@/common/seo"

/** Build SEO head object for a tools page. */
function toolsMeta(
  title: string,
  description: string,
  path: string,
  image: OgImageKey,
) {
  return seoMeta({ title, description, path, image })
}

export { toolsMeta }
