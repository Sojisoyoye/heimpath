/**
 * Header language switch (task #323): a small "EN"/"DE" button with a globe
 * that opens English / Deutsch. Used by the public header, the app top bar
 * and the auth pages. Rendered only when the German version is switched on.
 *
 * Switching goes through useLanguage: it saves the choice to the account
 * when logged in, remembers it on this device, and main.tsx moves public
 * pages between / and /de.
 */

import { Globe } from "lucide-react"
import { useTranslation } from "react-i18next"

import { FEATURES } from "@/common/constants/features"
import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { isLocale, SUPPORTED_LOCALES } from "@/i18n"
import { useLanguage } from "@/i18n/useLanguage"

interface IProps {
  /** Hide the globe on very narrow screens (the public header's CTA). */
  compact?: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/**
 * English / Deutsch as radio items, each labelled in its own language.
 * Shared by the header switch and the account menu's submenu.
 */
function LanguageOptions(props: Readonly<{ testIdPrefix: string }>) {
  const { testIdPrefix } = props
  const { t } = useTranslation()
  const { locale, setLanguage } = useLanguage()

  return (
    <DropdownMenuRadioGroup
      value={locale}
      onValueChange={(value) => {
        if (isLocale(value)) void setLanguage(value)
      }}
    >
      {SUPPORTED_LOCALES.map((option) => (
        <DropdownMenuRadioItem
          key={option}
          value={option}
          lang={option}
          data-testid={`${testIdPrefix}-${option}`}
        >
          {t(`language.${option}`)}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  )
}

function LanguageMenu(props: Readonly<IProps>) {
  const { compact } = props
  const { t } = useTranslation()
  const { locale, isSaving } = useLanguage()

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          disabled={isSaving}
          aria-label={t("language.switchLabel", {
            language: t(`language.${locale}`),
          })}
          className="h-8 gap-1 px-2 font-medium text-muted-foreground hover:text-foreground"
          data-testid="language-switch"
        >
          <Globe
            className={cn("size-4", compact && "hidden min-[380px]:block")}
            aria-hidden
          />
          <span className="uppercase" aria-hidden>
            {locale}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-36">
        <LanguageOptions testIdPrefix="language-option" />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Default component. The switch, or nothing while German is off. */
function LanguageSwitch(props: Readonly<IProps>) {
  if (!FEATURES.germanLanguage) return null
  return <LanguageMenu {...props} />
}

/******************************************************************************
                              Export
******************************************************************************/

export { LanguageOptions, LanguageSwitch }
