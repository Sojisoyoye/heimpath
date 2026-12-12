/**
 * Professional Detail Component
 * Full profile view with reviews and review form
 */

import { Link } from "@tanstack/react-router"
import {
  ArrowLeft,
  BadgeCheck,
  Clock,
  Globe,
  Mail,
  MapPin,
  MessageSquare,
  MousePointerClick,
  Phone,
  ThumbsUp,
} from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { formatDate, formatNumber, formatRate } from "@/common/utils/formatters"
import { formatLanguages } from "@/common/utils/languageNames"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { useTrackClick } from "@/hooks/mutations"
import useAuth from "@/hooks/useAuth"
import type {
  ProfessionalDetail as ProfessionalDetailType,
  ProfessionalReview as ProfessionalReviewType,
  ServiceType,
} from "@/models/professional"
import { SERVICE_TYPE_LABELS } from "@/models/professional"
import { ContactModal } from "./ContactModal"
import { LocalizedTextBlock } from "./LocalizedTextBlock"
import { ReviewForm } from "./ReviewForm"
import { StarRating } from "./StarRating"

interface IProps {
  professional: ProfessionalDetailType | null
  isLoading?: boolean
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Short numeric date, "12/11/2026" in English and "11.12.2026" in German. */
const REVIEW_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "numeric",
  day: "numeric",
}

/******************************************************************************
                              Components
******************************************************************************/

/** Review item display. */
function ReviewItem(props: Readonly<{ review: ProfessionalReviewType }>) {
  const { review } = props
  const { t } = useTranslation("professionals")

  return (
    <div className="space-y-2 py-4">
      <div className="flex items-center gap-3 flex-wrap">
        <StarRating rating={review.rating} />
        <span className="text-xs text-muted-foreground">
          {formatDate(review.createdAt, REVIEW_DATE_FORMAT)}
        </span>
        {review.serviceUsed && (
          <Badge variant="outline" className="text-xs">
            {t(`services.${review.serviceUsed}`)}
          </Badge>
        )}
        {review.languageUsed && (
          <Badge variant="outline" className="text-xs">
            {review.languageUsed}
          </Badge>
        )}
        {review.wouldRecommend != null && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <ThumbsUp
              className={`h-3 w-3 ${review.wouldRecommend ? "" : "rotate-180"}`}
            />
            {review.wouldRecommend
              ? t("review.recommends")
              : t("review.doesNotRecommend")}
          </span>
        )}
        {review.responseTimeRating != null && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {t("review.responseScore", {
              score: formatNumber(review.responseTimeRating),
            })}
          </span>
        )}
      </div>
      <LocalizedTextBlock
        value={review.commentLocalized}
        fallback={review.comment}
        className="text-sm text-muted-foreground"
      />
    </div>
  )
}

/** Default component. Professional full profile view. */
function ProfessionalDetail(props: Readonly<IProps>) {
  const { professional, isLoading } = props
  const { user } = useAuth()
  const { mutate: trackClick } = useTrackClick()
  const [contactOpen, setContactOpen] = useState(false)
  const { t } = useTranslation("professionals")

  if (isLoading || !professional) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link to="/professionals">
        <Button variant="ghost" size="sm">
          <ArrowLeft className="h-4 w-4 mr-1" />
          {t("detail.back")}
        </Button>
      </Link>

      {/* Profile header */}
      <div className="space-y-3">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-bold">{professional.name}</h1>
          {professional.isVerified && (
            <Badge variant="outline">
              <BadgeCheck className="h-3.5 w-3.5 mr-1 text-primary" />
              {t("verified")}
            </Badge>
          )}
        </div>
        <Badge variant="outline">{t(`types.${professional.type}`)}</Badge>
        <div className="flex items-center gap-2">
          <StarRating
            rating={Math.round(professional.averageRating)}
            size="md"
          />
          <span className="text-sm text-muted-foreground">
            {formatNumber(professional.averageRating, 1)} (
            {t("reviewCount", { count: professional.reviewCount })})
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main content */}
        <div className="min-w-0 lg:col-span-2 space-y-6">
          {/* Description */}
          {(professional.descriptionLocalized || professional.description) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{t("detail.about")}</CardTitle>
              </CardHeader>
              <CardContent>
                <LocalizedTextBlock
                  value={professional.descriptionLocalized}
                  fallback={professional.description}
                  className="text-sm text-muted-foreground leading-relaxed"
                />
              </CardContent>
            </Card>
          )}

          {/* Trust signals */}
          {(professional.recommendationRate != null ||
            professional.reviewHighlights) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  {t("detail.trustSignals")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-6">
                  {professional.recommendationRate != null && (
                    <div className="flex items-center gap-2">
                      <ThumbsUp className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm font-medium">
                          {t("detail.recommendedRate", {
                            percent: formatRate(
                              Math.round(professional.recommendationRate),
                            ),
                          })}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t("detail.basedOn", {
                            count: professional.reviewCount,
                          })}
                        </p>
                      </div>
                    </div>
                  )}
                  {professional.reviewHighlights?.avgResponseTime != null && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm font-medium">
                          {t("detail.responseTimeScore", {
                            score: formatNumber(
                              professional.reviewHighlights.avgResponseTime,
                              1,
                            ),
                          })}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t("detail.averageRating")}
                        </p>
                      </div>
                    </div>
                  )}
                  {professional.reviewHighlights?.topServices &&
                    professional.reviewHighlights.topServices.length > 0 && (
                      <div>
                        <p className="text-sm font-medium mb-1">
                          {t("detail.topServices")}
                        </p>
                        <div className="flex gap-1.5">
                          {professional.reviewHighlights.topServices.map(
                            (svc) => (
                              <Badge
                                key={svc}
                                variant="outline"
                                className="text-xs"
                              >
                                {svc in SERVICE_TYPE_LABELS
                                  ? t(`services.${svc as ServiceType}`)
                                  : svc}
                              </Badge>
                            ),
                          )}
                        </div>
                      </div>
                    )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Reviews */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {t("detail.reviews", { count: professional.reviewCount })}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {professional.reviews.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  {t("detail.noReviews")}
                </p>
              ) : (
                <div className="divide-y">
                  {professional.reviews.map((review) => (
                    <ReviewItem key={review.id} review={review} />
                  ))}
                </div>
              )}
              <Separator className="my-4" />
              <ReviewForm professionalId={professional.id} />
            </CardContent>
          </Card>
        </div>

        {/* Sidebar - Contact info */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {t("detail.contactInfo")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2 text-sm">
                <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>{professional.city}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>{formatLanguages(professional.languages)}</span>
              </div>
              {professional.email && (
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                  <a
                    href={`mailto:${professional.email}`}
                    className="text-primary hover:underline"
                  >
                    {professional.email}
                  </a>
                </div>
              )}
              {professional.phone && (
                <div className="flex items-center gap-2 text-sm">
                  <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                  <a
                    href={`tel:${professional.phone}`}
                    className="text-primary hover:underline"
                  >
                    {professional.phone}
                  </a>
                </div>
              )}
              {professional.website && (
                <div className="flex items-center gap-2 text-sm">
                  <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
                  <a
                    href={professional.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline truncate"
                  >
                    {professional.website.replace(/^https?:\/\//, "")}
                  </a>
                </div>
              )}

              <Separator />

              <Button
                className="w-full gap-2"
                onClick={() => {
                  trackClick(professional.id)
                  setContactOpen(true)
                }}
              >
                <MessageSquare className="h-4 w-4" />
                {t("detail.contact")}
              </Button>

              {user?.is_superuser && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
                  <MousePointerClick className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {t("detail.referralClicks", {
                      count: professional.clickCount,
                    })}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ContactModal
        professionalId={professional.id}
        professionalName={professional.name}
        open={contactOpen}
        onClose={() => setContactOpen(false)}
      />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ProfessionalDetail }
