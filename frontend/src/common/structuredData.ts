/**
 * schema.org JSON-LD builders shared by public SEO pages.
 * Render the result with <JsonLd /> from components/Common/JsonLd.
 */

import { SITE_URL } from "@/common/seo"
import { getLocale } from "@/i18n/locales"
import { publicPath } from "@/i18n/routing"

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

/** Absolute URL of a page in the current language (/de where one exists). */
function pageUrl(path: string): string {
  return `${SITE_URL}${publicPath(path, getLocale())}`
}

function buildBreadcrumbJsonLd(items: IBreadcrumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: pageUrl(item.path),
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
    mainEntityOfPage: pageUrl(options.path),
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
    url: pageUrl(options.path),
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: "HeimPath German Real Estate Glossary",
      url: pageUrl("/glossary"),
    },
  }
}

/******************************************************************************
                              Export
******************************************************************************/

export type { IBreadcrumb }
export { buildBreadcrumbJsonLd, buildArticleJsonLd, buildDefinedTermJsonLd }
