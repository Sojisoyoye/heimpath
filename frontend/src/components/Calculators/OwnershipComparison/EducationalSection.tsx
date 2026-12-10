/**
 * Educational Section
 * Collapsible card explaining private vs GmbH tax rules in Germany
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight, BookOpen, ChevronDown } from "lucide-react"
import { useState } from "react"
import { cn } from "@/common/utils"
import { AssumptionsNote } from "@/components/Common/AssumptionsNote"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

/******************************************************************************
                              Components
******************************************************************************/

function EducationalSection() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Card>
      <CardHeader
        className="cursor-pointer"
        onClick={() => setIsOpen((p) => !p)}
      >
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-5 w-5" />
              Understanding GmbH vs. Private Ownership
            </CardTitle>
            <CardDescription>
              Key tax differences for property investors in Germany
            </CardDescription>
          </div>
          <ChevronDown
            className={cn(
              "h-5 w-5 text-muted-foreground transition-transform",
              isOpen && "rotate-180",
            )}
          />
        </div>
      </CardHeader>
      {isOpen && (
        <CardContent className="space-y-6 text-sm">
          {/* Private Ownership */}
          <div className="space-y-2">
            <h4 className="font-semibold text-blue-700 dark:text-blue-400">
              Private Ownership (Privatvermögen)
            </h4>
            <div className="rounded-lg bg-blue-50/50 dark:bg-blue-950/20 p-4 space-y-2">
              <p>
                <strong>Rental income</strong> is taxed at your personal
                marginal rate (up to 45%) plus 5.5% solidarity surcharge.
                Depreciation (AfA) and mortgage interest are deductible.
              </p>
              <p>
                <strong>Capital gains</strong> are tax-free after a 10-year
                holding period (Spekulationsfrist). If sold before 10 years,
                gains are taxed at your personal marginal rate.
              </p>
              <p className="text-muted-foreground">
                Suits: Lower tax brackets, long-term hold (10+ years), single
                property investors.
              </p>
            </div>
          </div>

          {/* GmbH Ownership */}
          <div className="space-y-2">
            <h4 className="font-semibold text-purple-700 dark:text-purple-400">
              GmbH Holding (Vermögensverwaltende GmbH)
            </h4>
            <div className="rounded-lg bg-purple-50/50 dark:bg-purple-950/20 p-4 space-y-2">
              <p>
                <strong>Rental income</strong> is taxed at 15%
                Körperschaftsteuer + 5.5% Soli = 15.825%. A GmbH that only rents
                out its own property can claim the erweiterte Grundstückskürzung
                and pays no Gewerbesteuer; otherwise ~14% Gewerbesteuer is added
                (~29.8% total). Annual accounting costs apply (~4,000/yr).
              </p>
              <p>
                <strong>Selling</strong> has no 10-year waiting period. If the
                GmbH sells the property itself (asset deal), the gain is taxed
                at the same corporate rate. Only if a holding GmbH sells the
                shares of the property GmbH (share deal) does §8b KStG apply: 5%
                of the gain is taxable, about 1.5% effective.
              </p>
              <p>
                <strong>Distributions</strong> to shareholders are subject to
                26.375% Kapitalertragsteuer (25% + 5.5% Soli).
              </p>
              <p className="text-muted-foreground">
                Suits: Higher tax brackets (42%+), multiple properties,
                investors who reinvest within the GmbH.
              </p>
            </div>
          </div>

          {/* Key Decision Factors */}
          <div className="space-y-2">
            <h4 className="font-semibold">Key Decision Factors</h4>
            <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
              <li>
                The higher your personal tax rate, the more a GmbH saves on
                rental income taxation
              </li>
              <li>
                Private ownership wins if you hold 10+ years (tax-free capital
                gains) and have a low tax rate
              </li>
              <li>
                GmbH has fixed overhead costs (setup ~3,500, accounting
                ~4,000/yr) that must be offset by tax savings
              </li>
              <li>
                Distributions from the GmbH incur 26.375% tax — reinvesting
                within the GmbH defers this
              </li>
              <li>
                Consider consulting a Steuerberater (tax advisor) for your
                specific situation
              </li>
              <li>
                Non-resident investors: DBA treaties may affect how GmbH
                distributions are taxed in your home country —{" "}
                <Link
                  to="/calculators"
                  search={{ tab: "tax-guide" }}
                  className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                >
                  see the Cross-Border Tax Guide
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </li>
            </ul>
          </div>

          <AssumptionsNote>
            Based on simplified German tax rules. Actual tax obligations depend
            on individual circumstances. Church tax, municipal variations, and
            special deductions are not included.
          </AssumptionsNote>
        </CardContent>
      )}
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { EducationalSection }
