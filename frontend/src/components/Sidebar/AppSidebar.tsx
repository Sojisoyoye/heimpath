import {
  BookOpen,
  Building2,
  Calculator,
  CheckSquare,
  Compass,
  FileText,
  GraduationCap,
  Home,
  Landmark,
  Languages,
  MapPin,
  Scale,
  ScrollText,
  TrendingUp,
  University,
  UserCheck,
  Users,
} from "lucide-react"

import { FEATURES } from "@/common/constants/features"
import { SidebarAppearance } from "@/components/Common/Appearance"
import { Logo } from "@/components/Common/Logo"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/components/ui/sidebar"
import useAuth from "@/hooks/useAuth"
import { CollapsibleNavGroup } from "./CollapsibleNavGroup"
import { type Item, Main } from "./Main"
import { User } from "./User"

type NavItem = Item & { enabled?: boolean }

/** Core app: evaluating and buying a property */
const appItems: NavItem[] = [
  { icon: Home, title: "Dashboard", path: "/dashboard" },
  {
    icon: TrendingUp,
    title: "Evaluate Property",
    path: "/evaluate",
  },
  { icon: Compass, title: "Journeys", path: "/journeys" },
  {
    icon: Building2,
    title: "Portfolio",
    path: "/portfolio",
    enabled: FEATURES.portfolio,
  },
  {
    icon: FileText,
    title: "Documents",
    path: "/documents",
    enabled: FEATURES.documents,
  },
  {
    icon: ScrollText,
    title: "Contract Explainer",
    path: "/contract-explainer",
    enabled: FEATURES.contractExplainer,
  },
  { icon: Calculator, title: "Calculators", path: "/calculators" },
  {
    icon: CheckSquare,
    title: "Viewing Checklist",
    path: "/viewing-checklist",
  },
  {
    icon: UserCheck,
    title: "Professionals",
    path: "/professionals",
    enabled: FEATURES.professionals,
  },
]

/** Public reading content (laws, glossary, articles, guides) */
const learnItems: NavItem[] = [
  { icon: Scale, title: "Laws", path: "/laws" },
  { icon: Languages, title: "Glossary", path: "/glossary" },
  { icon: BookOpen, title: "Articles", path: "/articles" },
  { icon: MapPin, title: "City Guides", path: "/guides" },
  {
    icon: Landmark,
    title: "Mortgage Guide",
    path: "/mortgage-guide",
    enabled: FEATURES.mortgageGuide,
  },
  {
    icon: University,
    title: "Bank Account Guide",
    path: "/bank-account-guide",
    enabled: FEATURES.bankAccountGuide,
  },
]

/** Drop items whose feature flag is off. */
function visible(items: NavItem[]): Item[] {
  return items
    .filter((item) => item.enabled !== false)
    .map(({ enabled: _enabled, ...item }) => item)
}

export function AppSidebar() {
  const { user: currentUser } = useAuth()

  const items = currentUser?.is_superuser
    ? [...visible(appItems), { icon: Users, title: "Admin", path: "/admin" }]
    : visible(appItems)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-4 py-6 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:items-center">
        <Logo variant="responsive" />
      </SidebarHeader>
      <SidebarContent>
        <Main items={items} />
        <CollapsibleNavGroup
          title="Learn"
          icon={GraduationCap}
          items={visible(learnItems)}
        />
      </SidebarContent>
      <SidebarFooter>
        <SidebarAppearance />
        <User user={currentUser} />
      </SidebarFooter>
    </Sidebar>
  )
}

export default AppSidebar
