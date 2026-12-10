/**
 * Glossary Search Component
 * Search interface for German real estate terms
 */

import { useTranslation } from "react-i18next"

import { ContentSearch } from "@/components/Common/ContentSearch"
import { useGlossarySearch } from "@/hooks/queries"
import { GlossaryCard } from "./GlossaryCard"

interface IProps {
  onQueryChange?: (query: string) => void
  initialQuery?: string
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Glossary search with results grid. */
function GlossarySearch(props: Readonly<IProps>) {
  const { t } = useTranslation("learn")

  return (
    <ContentSearch
      {...props}
      placeholder={t("glossary.searchPlaceholder")}
      entityLabel="term"
      useSearchHook={useGlossarySearch}
      getCount={(data) => data.total}
      renderResults={(data) => (
        <ul aria-label={t("glossary.list.label")} className="border-t">
          {data.results.map((term) => (
            <li key={term.id}>
              <GlossaryCard term={term} layout="row" />
            </li>
          ))}
        </ul>
      )}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { GlossarySearch }
