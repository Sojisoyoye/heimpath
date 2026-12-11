/**
 * Property Card Component
 * Displays a portfolio property summary in a card format
 */

import { Link } from "@tanstack/react-router"
import { MapPin } from "lucide-react"
import { useTranslation } from "react-i18next"
import { formatEur } from "@/common/utils"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { PortfolioPropertySummary } from "@/models/portfolio"

interface IProps {
  property: PortfolioPropertySummary
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Property summary card with link to detail. */
function PropertyCard(props: Readonly<IProps>) {
  const { property } = props
  const { t } = useTranslation("portfolio")

  return (
    <Link to="/portfolio/$propertyId" params={{ propertyId: property.id }}>
      <Card className="transition-colors hover:bg-muted/50 group cursor-pointer">
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between">
            <CardTitle className="text-base font-semibold group-hover:underline line-clamp-1">
              {property.address}
            </CardTitle>
            <Badge variant="outline" className="shrink-0">
              {property.isVacant ? t("common.vacant") : t("common.occupied")}
            </Badge>
          </div>
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="h-3 w-3" />
            {property.postcode} {property.city}
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between text-sm">
            <div>
              <p className="text-muted-foreground">
                {t("common.purchasePrice")}
              </p>
              <p className="font-semibold">
                {formatEur(property.purchasePrice)}
              </p>
            </div>
            {property.monthlyRentTarget != null && (
              <div className="text-right">
                <p className="text-muted-foreground">
                  {t("common.monthlyRent")}
                </p>
                <p className="font-semibold">
                  {formatEur(property.monthlyRentTarget)}
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PropertyCard }
export default PropertyCard
