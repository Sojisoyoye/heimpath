/**
 * Shared Ownership View
 * Assumptions and headline figures of a shared ownership comparison. The
 * portfolio inputs, effective tax rates and yearly projections are not part
 * of the public view.
 */

import { Card, CardContent } from "@/components/ui/card"
import type { OwnershipComparisonPublic } from "@/models/ownershipComparison"
import { OwnershipComparisonHeadline } from "../../OwnershipComparison/OwnershipComparisonHeadline"
import { SharedFieldGrid } from "../SharedFieldGrid"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  comparison: OwnershipComparisonPublic
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Read-only comparison summary. */
function SharedOwnershipView(props: Readonly<IProps>) {
  const { comparison } = props

  return (
    <>
      <SharedFieldGrid
        title="Assumptions"
        fields={[
          {
            label: "Holding Period",
            value: `${comparison.holdingPeriod} years`,
          },
          {
            label: "Annual Appreciation",
            value: `${comparison.annualAppreciation}%`,
          },
        ]}
      />
      <Card>
        <CardContent className="pt-6">
          <OwnershipComparisonHeadline results={comparison} />
        </CardContent>
      </Card>
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedOwnershipView }
