/**
 * Rent Analyser
 * Unified tool combining market rent estimate (Mietspiegel) and
 * Mietpreisbremse compliance check into one progressive-disclosure flow.
 * Shared postcode, size, and building-year state pre-populates Section 2.
 */

import { useState } from "react"
import { CalculatorSection } from "../common/CalculatorLayout"
import { MarketRentSection } from "./MarketRentSection"
import { RentCeilingSection } from "./RentCeilingSection"

// ***************************************************************************
//                              Main Component
// ***************************************************************************

function RentAnalyser() {
  const [postcode, setPostcode] = useState("")
  const [sizeSqm, setSizeSqm] = useState("")
  const [buildingYear, setBuildingYear] = useState("")

  return (
    <div className="space-y-12">
      <CalculatorSection
        flush
        title="Market rent (Mietspiegel)"
        description="The usual rent for any German postcode. City data for 9 major cities; state averages everywhere else."
      >
        <MarketRentSection
          postcode={postcode}
          onPostcodeChange={setPostcode}
          sizeSqm={sizeSqm}
          onSizeSqmChange={setSizeSqm}
          buildingYear={buildingYear}
          onBuildingYearChange={setBuildingYear}
        />
      </CalculatorSection>

      <CalculatorSection
        title="Rent cap check (Mietpreisbremse)"
        description="Check whether a rent is above the legal cap under §556d BGB. Postcode and size carry over from above."
      >
        <RentCeilingSection
          postcode={postcode}
          onPostcodeChange={setPostcode}
          sizeSqm={sizeSqm}
          onSizeSqmChange={setSizeSqm}
          buildingYear={buildingYear}
          onBuildingYearChange={setBuildingYear}
        />
      </CalculatorSection>
    </div>
  )
}

// ***************************************************************************
//                              Export
// ***************************************************************************

export { RentAnalyser }
