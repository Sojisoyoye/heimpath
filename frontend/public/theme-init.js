// Sets the theme class before first paint, so a saved dark theme does not flash
// light. Loaded as a blocking file because the CSP (script-src 'self') forbids
// inline scripts. Mirrors readStoredTheme in src/components/theme-provider.tsx.
;(() => {
  try {
    let theme = localStorage.getItem("heimpath-theme")
    if (theme !== "light" && theme !== "dark" && theme !== "system") {
      const legacy = localStorage.getItem("vite-ui-theme")
      theme = legacy === "dark" || legacy === "system" ? legacy : "light"
    }
    const isDark =
      theme === "dark" ||
      (theme === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches)
    document.documentElement.classList.add(isDark ? "dark" : "light")
  } catch {
    // Storage unavailable: stay on the light default.
  }
})()
