import { Link } from "@tanstack/react-router"
import { BarChart2, ExternalLink, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

/******************************************************************************
                              Types
******************************************************************************/

interface IHypofriendCardProps {
  title: string
  icon: LucideIcon
}

interface IRentVsBuyCardProps {
  title: string
  body: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Card linking to Hypofriend's online pre-approval (mortgage and bank guides). */
function HypofriendCtaCard(props: Readonly<IHypofriendCardProps>) {
  const { title, icon: Icon } = props
  const { t } = useTranslation("guides")

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-5">
        <div className="flex items-center gap-2">
          <Icon aria-hidden="true" className="h-5 w-5 text-primary" />
          <p className="text-lg font-semibold">{title}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          {t("ctas.hypofriendBody")}
        </p>
        <Button asChild variant="outline" size="sm" className="mt-auto w-fit">
          <a
            href="https://www.hypofriend.de"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink className="mr-1.5 h-4 w-4" />
            {t("ctas.visitHypofriend")}
          </a>
        </Button>
      </CardContent>
    </Card>
  )
}

/** Full-width card linking to the rent vs. buy calculator. */
function RentVsBuyCtaCard(props: Readonly<IRentVsBuyCardProps>) {
  const { title, body } = props
  const { t } = useTranslation("guides")

  return (
    <Card className="sm:col-span-2">
      <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <BarChart2 aria-hidden="true" className="h-5 w-5 text-primary" />
            <p className="text-lg font-semibold">{title}</p>
          </div>
          <p className="text-sm text-muted-foreground">{body}</p>
        </div>
        <Button asChild variant="outline" size="sm" className="w-fit shrink-0">
          <Link to="/tools/rent-vs-buy-calculator">
            {t("tools.rentVsBuyCalculator")}
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { HypofriendCtaCard, RentVsBuyCtaCard }
