/**
 * Bookmark Button Component
 * Toggle bookmark for a law
 */

import { Bookmark, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import { useToggleBookmark } from "@/hooks/mutations"
import useRequireAuth from "@/hooks/useRequireAuth"

interface IProps {
  lawId: string
  isBookmarked: boolean
  variant?: "default" | "ghost" | "outline"
  size?: "default" | "sm" | "lg" | "icon"
  showLabel?: boolean
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Bookmark toggle button. Anonymous visitors (this
 * button can render on public /laws and /laws/$lawId pages) are prompted
 * to log in instead of firing an authenticated mutation that would 401. */
function BookmarkButton(props: IProps) {
  const {
    lawId,
    isBookmarked,
    variant = "ghost",
    size = "icon",
    showLabel = false,
    className,
  } = props

  const { t } = useTranslation("learn")
  const { toggle, isPending } = useToggleBookmark()
  const label = isBookmarked
    ? t("laws.bookmark.remove")
    : t("laws.bookmark.add")
  const { requireAuth } = useRequireAuth()

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (!requireAuth(t("laws.bookmark.loginPrompt"))) return

    toggle(lawId, isBookmarked)
  }

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleClick}
      disabled={isPending}
      className={cn(
        isBookmarked && "text-foreground",
        !isBookmarked && !showLabel && "text-ink-3 hover:text-foreground",
        className,
      )}
      title={label}
      aria-label={showLabel ? undefined : label}
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Bookmark className={cn("h-4 w-4", isBookmarked && "fill-current")} />
      )}
      {showLabel && (
        <span className="ml-2">
          {isBookmarked
            ? t("laws.bookmark.bookmarked")
            : t("laws.bookmark.bookmark")}
        </span>
      )}
    </Button>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { BookmarkButton }
