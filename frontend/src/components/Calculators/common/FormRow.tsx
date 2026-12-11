/**
 * FormRow
 * Horizontal label-input layout that stacks vertically on mobile
 */

import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Label } from "@/components/ui/label"
import { FieldTooltip } from "./FieldTooltip"

interface IProps {
  htmlFor?: string
  label: string
  tooltip?: string
  required?: boolean
  optional?: boolean
  error?: string
  /** Muted help line under the input. Example values go in the input's placeholder. */
  hint?: string
  children: ReactNode
}

/******************************************************************************
                              Components
******************************************************************************/

/** Horizontal label-input row. Stacks on mobile, inline on sm+. */
function FormRow(props: IProps) {
  const { t } = useTranslation("calculators")
  const { htmlFor, label, tooltip, required, optional, error, hint, children } =
    props
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
      {/* Block wrapper, inline Label: the text, "(optional)" and the info
          icon wrap as one line of text, so the icon always sits right after
          the last word. The icon stays outside the Label so its button name
          ("More about …") is not added to the input's accessible name. */}
      <div className="block leading-snug sm:w-48 sm:shrink-0">
        <Label htmlFor={htmlFor} className="inline leading-snug">
          {label}
          {required && <span className="text-destructive ml-0.5">*</span>}
          {optional && (
            <span className="ml-1 font-normal text-muted-foreground">
              {t("common.optional")}
            </span>
          )}
        </Label>
        {tooltip && <FieldTooltip text={tooltip} label={label} />}
      </div>
      <div className="min-w-0 sm:flex-1">
        {children}
        {hint && !error && (
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        )}
        {error && (
          <p
            id={htmlFor ? `${htmlFor}-error` : undefined}
            className="mt-1 text-xs text-destructive"
          >
            {error}
          </p>
        )}
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FormRow }
