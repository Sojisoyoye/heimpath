/**
 * Advisory List
 * Headed bullet list of advice or documents; renders nothing when empty.
 */

import type { ElementType } from "react"

import { cn } from "@/common/utils"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  title: string
  items: string[]
  icon: ElementType
  headingIconClass?: string
  itemIconClass?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Icon-bulleted list with a heading. */
function AdvisoryList(props: Readonly<IProps>) {
  const { title, items, icon: Icon, headingIconClass, itemIconClass } = props
  if (items.length === 0) return null

  return (
    <div className="space-y-2">
      <h4 className="flex items-center gap-2 text-sm font-medium">
        <Icon aria-hidden="true" className={cn("h-4 w-4", headingIconClass)} />
        {title}
      </h4>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-sm">
            <Icon
              aria-hidden="true"
              className={cn("mt-0.5 h-4 w-4 shrink-0", itemIconClass)}
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AdvisoryList }
