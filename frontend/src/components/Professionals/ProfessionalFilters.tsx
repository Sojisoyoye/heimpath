/**
 * Professional Filters Component
 * Filter controls for the professional directory
 */

import { Filter, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import { formatNumber } from "@/common/utils/formatters"
import { languageName, sortByLanguageName } from "@/common/utils/languageNames"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useProfessionalFilterOptions } from "@/hooks/queries"
import type {
  ProfessionalFilter,
  ProfessionalType,
} from "@/models/professional"

interface IProps {
  filters: ProfessionalFilter
  onFiltersChange: (filters: ProfessionalFilter) => void
}

/******************************************************************************
                              Constants
******************************************************************************/

const PROFESSIONAL_TYPES: ProfessionalType[] = [
  "lawyer",
  "notary",
  "tax_advisor",
  "mortgage_broker",
  "real_estate_agent",
]

const MIN_RATINGS = [3, 4, 4.5]

const SORT_OPTIONS = ["rating", "reviews", "recommended"] as const

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Filter controls for professional directory. */
function ProfessionalFilters(props: Readonly<IProps>) {
  const { filters, onFiltersChange } = props
  const { data: filterOptions } = useProfessionalFilterOptions()
  const { t } = useTranslation("professionals")

  const cities = filterOptions?.cities ?? []
  const languages = sortByLanguageName(filterOptions?.languages ?? [])

  const activeFilterCount = [
    filters.type,
    filters.city,
    filters.language,
    filters.minRating,
  ].filter(Boolean).length

  function handleClearFilters() {
    onFiltersChange({ page: 1, pageSize: filters.pageSize })
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Filter className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium">{t("filters.title")}</span>
        {activeFilterCount > 0 && (
          <Badge variant="secondary" className="text-xs">
            {activeFilterCount}
          </Badge>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        {/* Type filter */}
        <Select
          value={filters.type ?? "all"}
          onValueChange={(v) =>
            onFiltersChange({
              ...filters,
              type: v === "all" ? undefined : (v as ProfessionalType),
              page: 1,
            })
          }
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder={t("filters.allTypes")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filters.allTypes")}</SelectItem>
            {PROFESSIONAL_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {t(`types.${type}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* City filter */}
        <Select
          value={filters.city ?? "all"}
          onValueChange={(v) =>
            onFiltersChange({
              ...filters,
              city: v === "all" ? undefined : v,
              page: 1,
            })
          }
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder={t("filters.allCities")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filters.allCities")}</SelectItem>
            {cities.map((city) => (
              <SelectItem key={city} value={city}>
                {city}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Language filter */}
        <Select
          value={filters.language ?? "all"}
          onValueChange={(v) =>
            onFiltersChange({
              ...filters,
              language: v === "all" ? undefined : v,
              page: 1,
            })
          }
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder={t("filters.allLanguages")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filters.allLanguages")}</SelectItem>
            {languages.map((lang) => (
              <SelectItem key={lang} value={lang}>
                {languageName(lang)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Min rating filter */}
        <Select
          value={filters.minRating?.toString() ?? "all"}
          onValueChange={(v) =>
            onFiltersChange({
              ...filters,
              minRating: v === "all" ? undefined : Number(v),
              page: 1,
            })
          }
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder={t("filters.anyRating")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filters.anyRating")}</SelectItem>
            {MIN_RATINGS.map((r) => (
              <SelectItem key={r} value={r.toString()}>
                {t("filters.minRating", { rating: formatNumber(r) })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Sort by */}
        <Select
          value={filters.sortBy ?? "rating"}
          onValueChange={(v) =>
            onFiltersChange({
              ...filters,
              sortBy: v === "rating" ? undefined : v,
              page: 1,
            })
          }
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder={t("filters.sortBy")} />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((opt) => (
              <SelectItem key={opt} value={opt}>
                {t(`filters.sort.${opt}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Clear filters */}
        {activeFilterCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearFilters}
            className="text-muted-foreground"
          >
            <X className="h-4 w-4 mr-1" />
            {t("filters.clear")}
          </Button>
        )}
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ProfessionalFilters }
