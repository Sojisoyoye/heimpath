/**
 * Feedback Dialog
 * Dialog for beta testers to submit feedback. Opened from the account menu.
 */

import { type RefObject, useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useSubmitFeedback } from "@/hooks/mutations/useFeedbackMutations"

/******************************************************************************
                              Constants
******************************************************************************/

const CATEGORIES = [
  "bug",
  "feature_request",
  "improvement",
  "question",
  "other",
] as const

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Element to focus when the dialog closes, e.g. the menu that opened it. */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Controlled feedback dialog with the feedback form. */
function FeedbackDialog(props: Readonly<IProps>) {
  const { open, onOpenChange, returnFocusRef } = props
  const { t } = useTranslation("common")
  const [category, setCategory] = useState("")
  const [message, setMessage] = useState("")

  const submitMutation = useSubmitFeedback(() => {
    onOpenChange(false)
    setCategory("")
    setMessage("")
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    submitMutation.mutate({
      category,
      message,
      pageUrl: window.location.pathname,
    })
  }

  const isValid = category.length > 0 && message.trim().length >= 10

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md"
        onCloseAutoFocus={(e) => {
          if (!returnFocusRef?.current) return
          e.preventDefault()
          returnFocusRef.current.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("feedback.title")}</DialogTitle>
          <DialogDescription>{t("feedback.description")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="feedback-category">{t("feedback.category")}</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="feedback-category">
                <SelectValue placeholder={t("feedback.categoryPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {t(`feedback.categories.${cat}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="feedback-message">{t("feedback.message")}</Label>
            <Textarea
              id="feedback-message"
              placeholder={t("feedback.messagePlaceholder")}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
            />
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={!isValid || submitMutation.isPending}
          >
            {submitMutation.isPending
              ? t("feedback.submitting")
              : t("feedback.submit")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FeedbackDialog }
