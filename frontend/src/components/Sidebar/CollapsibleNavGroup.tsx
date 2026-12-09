import { Link as RouterLink, useRouterState } from "@tanstack/react-router"
import { ChevronRight, type LucideIcon } from "lucide-react"
import { useEffect, useState } from "react"

import { cn } from "@/common/utils"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar"
import type { Item } from "./Main"

interface IProps {
  title: string
  icon: LucideIcon
  items: Item[]
}

/** True when the current path is the item's path or nested under it. */
function isPathActive(currentPath: string, itemPath: string): boolean {
  return currentPath === itemPath || currentPath.startsWith(`${itemPath}/`)
}

/**
 * A sidebar entry that looks like the other items and expands to show its
 * sub-pages. Closed by default; opens on click, and opens by itself when the
 * current page is one of its sub-pages so the active item stays visible.
 */
export function CollapsibleNavGroup({ title, icon: Icon, items }: IProps) {
  const { isMobile, setOpenMobile, state, setOpen } = useSidebar()
  const currentPath = useRouterState().location.pathname
  const hasActiveChild = items.some((item) =>
    isPathActive(currentPath, item.path),
  )
  const [isOpen, setIsOpen] = useState(hasActiveChild)

  useEffect(() => {
    if (hasActiveChild) setIsOpen(true)
  }, [hasActiveChild])

  if (items.length === 0) return null

  const handleToggle = () => {
    // In icon-only mode the sub-menu is hidden, so expand the sidebar first
    if (state === "collapsed" && !isMobile) {
      setOpen(true)
      setIsOpen(true)
      return
    }
    setIsOpen((open) => !open)
  }

  const handleItemClick = () => {
    if (isMobile) setOpenMobile(false)
  }

  const submenuId = `nav-group-${title.toLowerCase().replace(/\W+/g, "-")}`

  return (
    <SidebarGroup className="py-0">
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip={title}
              onClick={handleToggle}
              aria-expanded={isOpen}
              aria-controls={submenuId}
              data-testid="nav-group-toggle"
            >
              <Icon className={cn(hasActiveChild && "text-primary")} />
              <span>{title}</span>
              <ChevronRight
                className={cn(
                  "ml-auto transition-transform duration-200",
                  isOpen && "rotate-90",
                )}
              />
            </SidebarMenuButton>
            {isOpen && (
              <SidebarMenuSub id={submenuId}>
                {items.map((item) => {
                  const isActive = isPathActive(currentPath, item.path)
                  return (
                    <SidebarMenuSubItem key={item.title}>
                      <SidebarMenuSubButton
                        asChild
                        isActive={isActive}
                        className="h-8"
                      >
                        <RouterLink to={item.path} onClick={handleItemClick}>
                          <item.icon
                            className={cn(isActive && "text-primary")}
                          />
                          <span>{item.title}</span>
                        </RouterLink>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  )
                })}
              </SidebarMenuSub>
            )}
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
