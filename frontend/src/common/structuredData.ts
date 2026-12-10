/**
 * schema.org JSON-LD builders shared by public SEO pages.
 * Render the result with <JsonLd /> from components/Common/JsonLd.
 */

import { SITE_URL } from "@/common/seo"

/******************************************************************************
                              Types
******************************************************************************/

interface IBreadcrumb {
  name: string
  /** Site-relative path, e.g. "/guides/berlin". */
  path: string
}

interface IArticleOptions {
  headline: string
  description: string
  path: string
  /** ISO date. */
  dateModified: string
}

interface IDefinedTermOptions {
  name: string
  alternateName: string
  description: string
  path: string
}

/******************************************************************************
                              Functions
******************************************************************************/

function buildBreadcrumbJsonLd(items: IBreadcrumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  }
}

function buildArticleJsonLd(options: IArticleOptions) {
  const organization = {
    "@type": "Organization",
    name: "HeimPath",
    url: SITE_URL,
  }
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: options.headline,
    description: options.description,
    mainEntityOfPage: `${SITE_URL}${options.path}`,
    dateModified: options.dateModified,
    author: organization,
    publisher: organization,
  }
}

function buildDefinedTermJsonLd(options: IDefinedTermOptions) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: options.name,
    alternateName: options.alternateName,
    description: options.description,
    url: `${SITE_URL}${options.path}`,
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: "HeimPath German Real Estate Glossary",
      url: `${SITE_URL}/glossary`,
    },
  }
}

/******************************************************************************
                              Export
******************************************************************************/

export type { IBreadcrumb }
export { buildBreadcrumbJsonLd, buildArticleJsonLd, buildDefinedTermJsonLd }
