/**
 * Professional Card Component
 * Displays a professional summary in a card format
 */

import { Link } from "@tanstack/react-router"
import { BadgeCheck, Globe, Mail, MapPin, Phone, ThumbsUp } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"
import { formatNumber, formatRate } from "@/common/utils/formatters"
import { formatLanguages } from "@/common/utils/languageNames"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useTrackClick } from "@/hooks/mutations"
import type { Professional } from "@/models/professional"
import { LocalizedTextBlock } from "./LocalizedTextBlock"
import { SaveProfessionalButton } from "./SaveProfessionalButton"
import { StarRating } from "./StarRating"

interface IProps {
  professional: Professional
  isSaved?: boolean
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Professional summary card. */
function ProfessionalCard(props: Readonly<IProps>) {
  const { professional, isSaved = false, className } = props
  const { mutate: trackClick } = useTrackClick()
  const { t } = useTranslation("professionals")

  return (
    <Link
      to="/professionals/$professionalId"
      params={{ professionalId: professional.id }}
      className="block"
      onClick={() => trackClick(professional.id)}
    >
      <Card
        className={cn(
          "relative cursor-pointer transition-colors hover:bg-muted/50 group h-full",
          className,
        )}
      >
        <SaveProfessionalButton
          professionalId={professional.id}
          isSaved={isSaved}
        />
        <CardHeader className="pb-2">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="text-xs">
                {t(`types.${professional.type}`)}
              </Badge>
              {professional.isVerified && (
                <Badge variant="outline" className="text-xs">
                  <BadgeCheck className="h-3 w-3 mr-1 text-primary" />
                  {t("verified")}
                </Badge>
              )}
            </div>
            <CardTitle className="text-base font-semibold group-hover:underline">
              {professional.name}
            </CardTitle>
            <div className="flex items-center gap-2">
              <StarRating rating={Math.round(professional.averageRating)} />
              <span className="text-xs text-muted-foreground">
                {formatNumber(professional.averageRating, 1)} (
                {t("reviewCount", { count: professional.reviewCount })})
              </span>
            </div>
            {professional.recommendationRate != null &&
              professional.recommendationRate > 80 &&
              professional.reviewCount >= 3 && (
                <Badge variant="outline" className="text-xs">
                  <ThumbsUp className="h-3 w-3 mr-1 text-primary" />
                  {t("card.recommendedBy", {
                    percent: formatRate(
                      Math.round(professional.recommendationRate),
                    ),
                  })}
                </Badge>
              )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              {professional.city}
            </span>
            <span className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 shrink-0" />
              {formatLanguages(professional.languages)}
            </span>
            {professional.email && (
              <span className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                {professional.email}
              </span>
            )}
            {professional.phone && (
              <span className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 shrink-0" />
                {professional.phone}
              </span>
            )}
          </div>
          <LocalizedTextBlock
            value={professional.descriptionLocalized}
            fallback={professional.description}
            className="text-sm text-muted-foreground line-clamp-2"
            compact
          />
          <span className="inline-block text-sm font-medium text-primary group-hover:underline">
            {t("card.viewProfile")}
          </span>
        </CardContent>
      </Card>
    </Link>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ProfessionalCard }
