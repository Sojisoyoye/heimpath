/**
 * Mortgage Eligibility Checker
 * Unified tool combining lender access overview (quick profile) and
 * numeric financing assessment (detailed). Residency, employment and
 * property use are asked once and feed both sections (audit P1-13).
 */

import { useState } from "react"
import { useTranslation } from "react-i18next"

import { CalculatorSection } from "../common/CalculatorLayout"
import { FormRow } from "../common/FormRow"
import { OptionSelect } from "../common/OptionSelect"
import type { PropertyUse } from "../MortgageEligibilityGuide/types"
import { EMPLOYMENT_OPTIONS, RESIDENCY_OPTIONS } from "./assessmentOptions"
import { DetailedAssessment } from "./DetailedAssessment"
import { QuickProfile } from "./QuickProfile"
import { EMPTY_PROFILE, type ISharedProfile } from "./sharedProfile"

// ***************************************************************************
//                              Constants
// ***************************************************************************

const PROPERTY_USES: readonly PropertyUse[] = ["primary", "rental"]

// ***************************************************************************
//                              Components
// ***************************************************************************

interface ISituationProps {
  profile: ISharedProfile
  onChange: (profile: ISharedProfile) => void
}

/** The three answers both sections use. */
function SituationFields(props: Readonly<ISituationProps>) {
  const { profile, onChange } = props
  const { t } = useTranslation("calculators")

  return (
    <div className="space-y-4">
      <FormRow
        htmlFor="el-residency"
        label={t("eligibility.detailed.residencyLabel")}
      >
        <OptionSelect
          id="el-residency"
          value={profile.residency}
          onChange={(residency) => onChange({ ...profile, residency })}
          options={RESIDENCY_OPTIONS}
          getLabel={(v) => t(`eligibility.detailed.residencyOptions.${v}`)}
          placeholder={t("eligibility.detailed.selectStatus")}
        />
      </FormRow>
      <FormRow
        htmlFor="el-employment"
        label={t("eligibility.detailed.employmentStatusLabel")}
      >
        <OptionSelect
          id="el-employment"
          value={profile.employment}
          onChange={(employment) => onChange({ ...profile, employment })}
          options={EMPLOYMENT_OPTIONS}
          getLabel={(v) => t(`eligibility.detailed.employmentOptions.${v}`)}
          placeholder={t("eligibility.detailed.selectStatus")}
        />
      </FormRow>
      <FormRow
        htmlFor="el-property-use"
        label={t("eligibility.quick.propertyUseLabel")}
      >
        <OptionSelect
          id="el-property-use"
          value={profile.propertyUse}
          onChange={(propertyUse) => onChange({ ...profile, propertyUse })}
          options={PROPERTY_USES}
          getLabel={(v) => t(`eligibility.quick.propertyUse.${v}`)}
          placeholder={t("eligibility.quick.propertyUsePlaceholder")}
        />
      </FormRow>
    </div>
  )
}

function MortgageEligibilityChecker() {
  const { t } = useTranslation("calculators")
  const [profile, setProfile] = useState<ISharedProfile>(EMPTY_PROFILE)

  return (
    <div className="space-y-12">
      <CalculatorSection
        title={t("eligibility.situationSection")}
        description={t("eligibility.situationDescription")}
      >
        <SituationFields profile={profile} onChange={setProfile} />
      </CalculatorSection>

      <CalculatorSection
        flush
        title={t("eligibility.lenderSection")}
        description={t("eligibility.lenderDescription")}
      >
        <QuickProfile profile={profile} />
      </CalculatorSection>

      <CalculatorSection
        title={t("eligibility.assessmentSection")}
        description={t("eligibility.assessmentDescription")}
      >
        <DetailedAssessment profile={profile} onProfileChange={setProfile} />
      </CalculatorSection>
    </div>
  )
}

// ***************************************************************************
//                              Export
// ***************************************************************************

export { MortgageEligibilityChecker }
