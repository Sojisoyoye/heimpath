/**
 * Contact Modal Component
 * Modal form to submit a contact inquiry to a professional
 */

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useSubmitInquiry } from "@/hooks/mutations"

interface IProps {
  professionalId: string
  professionalName: string
  open: boolean
  onClose: () => void
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Contact inquiry modal form. */
function ContactModal(props: Readonly<IProps>) {
  const { professionalId, professionalName, open, onClose } = props
  const [senderName, setSenderName] = useState("")
  const [senderEmail, setSenderEmail] = useState("")
  const [message, setMessage] = useState("")

  const submitInquiry = useSubmitInquiry(professionalId)
  const { t } = useTranslation("professionals")

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!senderName.trim() || !senderEmail.trim() || !message.trim()) return

    submitInquiry.mutate(
      {
        senderName: senderName.trim(),
        senderEmail: senderEmail.trim(),
        message: message.trim(),
      },
      {
        onSuccess: () => {
          setSenderName("")
          setSenderEmail("")
          setMessage("")
          onClose()
        },
      },
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose()
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t("contact.title", { name: professionalName })}
          </DialogTitle>
          <DialogDescription>{t("contact.description")}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="inquiry-name" className="text-sm font-medium">
              {t("contact.name")}
            </label>
            <Input
              id="inquiry-name"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder={t("contact.namePlaceholder")}
              maxLength={255}
              required
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="inquiry-email" className="text-sm font-medium">
              {t("contact.email")}
            </label>
            <Input
              id="inquiry-email"
              type="email"
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder={t("contact.emailPlaceholder")}
              maxLength={255}
              required
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="inquiry-message" className="text-sm font-medium">
              {t("contact.message")}
            </label>
            <Textarea
              id="inquiry-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t("contact.messagePlaceholder")}
              maxLength={2000}
              rows={5}
              required
            />
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={onClose}>
              {t("contact.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={
                !senderName.trim() ||
                !senderEmail.trim() ||
                !message.trim() ||
                submitInquiry.isPending
              }
            >
              {submitInquiry.isPending
                ? t("contact.sending")
                : t("contact.send")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ContactModal }
