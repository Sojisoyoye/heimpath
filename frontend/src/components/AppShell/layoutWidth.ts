/**
 * Content width of the app shell, chosen per route with `staticData`.
 *
 * List and reading screens of the redesign (Your properties, Learn) use the
 * 1040px column of docs/product/in-app-ux-redesign.md §4.4; screens not yet
 * redesigned keep the wider 1280px container they were built for.
 */

import { useMatches } from "@tanstack/react-router"

type ShellWidth = "narrow" | "wide"

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    /** App shell content width; "wide" when unset */
    shellWidth?: ShellWidth
  }
}

const WIDTH_CLASS: Record<ShellWidth, string> = {
  narrow: "max-w-[1040px]",
  wide: "max-w-7xl",
}

/** Max-width class for the deepest matched route that sets one. */
function useShellWidthClass(): string {
  const width = useMatches({
    select: (matches) =>
      [...matches].reverse().find((m) => m.staticData?.shellWidth)?.staticData
        ?.shellWidth ?? "wide",
  })
  return WIDTH_CLASS[width]
}

export type { ShellWidth }
export { useShellWidthClass }
