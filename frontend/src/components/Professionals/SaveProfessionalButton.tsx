/**
 * Save Professional Button Component
 * Heart icon toggle for saving/unsaving a professional
 */

import { Heart } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"
import { useSaveProfessional, useUnsaveProfessional } from "@/hooks/mutations"

interface IProps {
  professionalId: string
  isSaved: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Heart toggle button for saving a professional. */
function SaveProfessionalButton({ professionalId, isSaved }: Readonly<IProps>) {
  const { mutate: save, isPending: isSaving } = useSaveProfessional()
  const { mutate: unsave, isPending: isUnsaving } = useUnsaveProfessional()

  const { t } = useTranslation("professionals")
  const isPending = isSaving || isUnsaving

  function handleClick(e: React.MouseEvent) {
    // Prevent the parent <Link> from navigating
    e.preventDefault()
    e.stopPropagation()

    if (isPending) return

    if (isSaved) {
      unsave(professionalId)
    } else {
      save(professionalId)
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      aria-label={isSaved ? t("save.remove") : t("save.add")}
      className={cn(
        "absolute top-3 right-3 z-10 rounded-full p-1.5 transition-colors",
        "hover:bg-muted",
        isPending && "opacity-50 cursor-not-allowed",
      )}
    >
      <Heart
        className={cn(
          "h-4 w-4 transition-colors",
          isSaved ? "fill-primary text-primary" : "text-primary",
        )}
      />
    </button>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SaveProfessionalButton }
