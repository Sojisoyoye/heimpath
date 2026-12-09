/**
 * Guide Actions Context
 * Lets compact surfaces (the quick plan's "Learn more") hide the links,
 * uploads and calculators inside step guides, so each screen keeps one
 * primary call to action. Guides show their actions by default.
 */

import { createContext, useContext } from "react"

/******************************************************************************
                              Context
******************************************************************************/

const GuideActionsContext = createContext(true)

/******************************************************************************
                              Functions
******************************************************************************/

/** False inside a compact guide: hide CTAs, uploads and embedded tools. */
function useShowGuideActions(): boolean {
  return useContext(GuideActionsContext)
}

/******************************************************************************
                              Export
******************************************************************************/

export { GuideActionsContext, useShowGuideActions }
