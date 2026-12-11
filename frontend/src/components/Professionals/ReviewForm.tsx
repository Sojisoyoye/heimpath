/**
 * Review Form Component
 * Submit a review for a professional (auth-gated)
 */

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useSubmitReview } from "@/hooks/mutations"
import useAuth from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
import type { ServiceType } from "@/models/professional"
import { SERVICE_TYPE_LABELS } from "@/models/professional"
import { StarRating } from "./StarRating"

interface IProps {
  professionalId: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Review submission form. */
function ReviewForm(props: Readonly<IProps>) {
  const { professionalId } = props
  const { user } = useAuth()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const { t } = useTranslation("professionals")
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState("")
  const [serviceUsed, setServiceUsed] = useState<ServiceType | undefined>()
  const [languageUsed, setLanguageUsed] = useState("")
  const [wouldRecommend, setWouldRecommend] = useState<boolean | undefined>()
  const [responseTimeRating, setResponseTimeRating] = useState(0)

  const submitReview = useSubmitReview(professionalId)

  if (!user) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center">
        <p className="text-sm text-muted-foreground">
          {t("reviewForm.loginPrompt")}
        </p>
      </div>
    )
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (rating === 0) return

    submitReview.mutate(
      {
        rating,
        comment: comment.trim() || undefined,
        serviceUsed,
        languageUsed: languageUsed.trim() || undefined,
        wouldRecommend,
        responseTimeRating: responseTimeRating || undefined,
      },
      {
        onSuccess: () => {
          showSuccessToast(t("reviewForm.submitted"))
          setRating(0)
          setComment("")
          setServiceUsed(undefined)
          setLanguageUsed("")
          setWouldRecommend(undefined)
          setResponseTimeRating(0)
        },
        onError: () => {
          showErrorToast(t("reviewForm.submitError"))
        },
      },
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h3 className="text-lg font-semibold">{t("reviewForm.title")}</h3>
      <div className="space-y-2">
        <span className="text-sm font-medium">{t("reviewForm.rating")}</span>
        <StarRating rating={rating} interactive size="md" onRate={setRating} />
      </div>
      <div className="space-y-2">
        <label htmlFor="review-comment" className="text-sm font-medium">
          {t("reviewForm.comment")}
        </label>
        <Textarea
          id="review-comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={t("reviewForm.commentPlaceholder")}
          maxLength={2000}
          rows={4}
        />
      </div>
      {/* Structured review prompts */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="service-used" className="text-sm font-medium">
            {t("reviewForm.serviceUsed")}
          </label>
          <Select
            value={serviceUsed ?? "none"}
            onValueChange={(v) =>
              setServiceUsed(v === "none" ? undefined : (v as ServiceType))
            }
          >
            <SelectTrigger id="service-used">
              <SelectValue placeholder={t("reviewForm.selectService")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">
                {t("reviewForm.selectService")}
              </SelectItem>
              {(Object.keys(SERVICE_TYPE_LABELS) as ServiceType[]).map(
                (value) => (
                  <SelectItem key={value} value={value}>
                    {t(`services.${value}`)}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <label htmlFor="language-used" className="text-sm font-medium">
            {t("reviewForm.languageUsed")}
          </label>
          <Input
            id="language-used"
            value={languageUsed}
            onChange={(e) => setLanguageUsed(e.target.value)}
            placeholder={t("reviewForm.languagePlaceholder")}
            maxLength={100}
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <span className="text-sm font-medium">
            {t("reviewForm.wouldRecommend")}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={wouldRecommend === true ? "default" : "outline"}
              onClick={() =>
                setWouldRecommend(wouldRecommend === true ? undefined : true)
              }
            >
              {t("reviewForm.yes")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={wouldRecommend === false ? "destructive" : "outline"}
              onClick={() =>
                setWouldRecommend(wouldRecommend === false ? undefined : false)
              }
            >
              {t("reviewForm.no")}
            </Button>
          </div>
        </div>
        <div className="space-y-2">
          <span className="text-sm font-medium">
            {t("reviewForm.responseTime")}
          </span>
          <StarRating
            rating={responseTimeRating}
            interactive
            size="md"
            onRate={setResponseTimeRating}
          />
        </div>
      </div>
      <Button type="submit" disabled={rating === 0 || submitReview.isPending}>
        {submitReview.isPending
          ? t("reviewForm.submitting")
          : t("reviewForm.submit")}
      </Button>
    </form>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ReviewForm }
