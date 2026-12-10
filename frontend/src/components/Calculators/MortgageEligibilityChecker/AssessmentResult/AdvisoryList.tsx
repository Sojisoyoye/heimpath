/**
 * Advisory List
 * A titled plain list in ink: strengths, improvements, documents.
 */

import {
  CalculatorList,
  CalculatorSubheading,
} from "../../common/CalculatorLayout"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  title: string
  items: string[]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Bulleted list with a heading; nothing when empty. */
function AdvisoryList(props: Readonly<IProps>) {
  const { title, items } = props
  if (items.length === 0) return null

  return (
    <div className="space-y-2">
      <CalculatorSubheading>{title}</CalculatorSubheading>
      <CalculatorList items={items} />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AdvisoryList }
