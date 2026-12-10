import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react"

export type Theme = "dark" | "light" | "system"

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
  /** Key used before `storageKey`; read once to carry over an explicit choice. */
  legacyStorageKey?: string
}

type ThemeProviderState = {
  theme: Theme
  resolvedTheme: "dark" | "light"
  setTheme: (theme: Theme) => void
}

const initialState: ThemeProviderState = {
  theme: "system",
  resolvedTheme: "light",
  setTheme: () => null,
}

const ThemeProviderContext = createContext<ThemeProviderState>(initialState)

const THEMES: readonly Theme[] = ["dark", "light", "system"]

function isTheme(value: string | null): value is Theme {
  return value !== null && (THEMES as readonly string[]).includes(value)
}

/**
 * Read the stored theme. On first load under `storageKey`, an explicit "dark"
 * or "system" saved under the legacy key is carried over; anything else falls
 * back to `defaultTheme` and is not written. The legacy key is then removed.
 * Storage errors (blocked or full storage) fall back to `defaultTheme`.
 * public/theme-init.js mirrors this to set the class before first paint.
 */
function readStoredTheme(
  storageKey: string,
  defaultTheme: Theme,
  legacyStorageKey?: string,
): Theme {
  if (typeof globalThis.window === "undefined") return defaultTheme
  try {
    const stored = localStorage.getItem(storageKey)
    if (isTheme(stored)) return stored
    if (!legacyStorageKey) return defaultTheme

    const legacy = localStorage.getItem(legacyStorageKey)
    localStorage.removeItem(legacyStorageKey)
    if (legacy === "dark" || legacy === "system") {
      localStorage.setItem(storageKey, legacy)
      return legacy
    }
  } catch {
    // Storage unavailable: use the default.
  }
  return defaultTheme
}

/** Save the theme; a storage error only loses persistence. */
function writeStoredTheme(storageKey: string, theme: Theme) {
  if (typeof globalThis.window === "undefined") return
  try {
    localStorage.setItem(storageKey, theme)
  } catch {
    // Storage unavailable: the choice lasts for this page only.
  }
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
  storageKey = "vite-ui-theme",
  legacyStorageKey,
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(() =>
    readStoredTheme(storageKey, defaultTheme, legacyStorageKey),
  )

  const getResolvedTheme = useCallback((theme: Theme): "dark" | "light" => {
    if (theme === "system") {
      return typeof globalThis.window !== "undefined" &&
        globalThis.window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
    }
    return theme
  }, [])

  const [resolvedTheme, setResolvedTheme] = useState<"dark" | "light">(() =>
    getResolvedTheme(theme),
  )

  const updateTheme = useCallback((newTheme: Theme) => {
    if (typeof globalThis.window === "undefined") return
    const root = globalThis.window.document.documentElement

    root.classList.remove("light", "dark")

    if (newTheme === "system") {
      const systemTheme = globalThis.window.matchMedia(
        "(prefers-color-scheme: dark)",
      ).matches
        ? "dark"
        : "light"

      root.classList.add(systemTheme)
      return
    }

    root.classList.add(newTheme)
  }, [])

  useEffect(() => {
    updateTheme(theme)
    setResolvedTheme(getResolvedTheme(theme))

    if (typeof globalThis.window === "undefined") return
    const mediaQuery = globalThis.window.matchMedia(
      "(prefers-color-scheme: dark)",
    )

    const handleChange = () => {
      if (theme === "system") {
        updateTheme("system")
        setResolvedTheme(getResolvedTheme("system"))
      }
    }

    mediaQuery.addEventListener("change", handleChange)

    return () => {
      mediaQuery.removeEventListener("change", handleChange)
    }
  }, [theme, updateTheme, getResolvedTheme])

  const value = {
    theme,
    resolvedTheme,
    setTheme: (theme: Theme) => {
      writeStoredTheme(storageKey, theme)
      setTheme(theme)
    },
  }

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext)

  if (context === undefined)
    throw new Error("useTheme must be used within a ThemeProvider")

  return context
}
