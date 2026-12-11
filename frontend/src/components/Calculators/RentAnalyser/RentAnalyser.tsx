/**
 * Rent Analyser
 * Unified tool combining market rent estimate (Mietspiegel) and
 * Mietpreisbremse compliance check into one progressive-disclosure flow.
 * Shared postcode, size, and building-year state pre-populates Section 2.
 */

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ProfessionalsLink } from "@/components/Professionals"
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
  const { t } = useTranslation("calculators")

  return (
    <div className="space-y-12">
      <CalculatorSection
        flush
        title={t("rentAnalyser.marketSection")}
        description={t("rentAnalyser.marketDescription")}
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
        title={t("rentAnalyser.ceilingSection")}
        description={t("rentAnalyser.ceilingDescription")}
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

      <ProfessionalsLink topic="tenancy" />
    </div>
  )
}

// ***************************************************************************
//                              Export
// ***************************************************************************

export { RentAnalyser }
