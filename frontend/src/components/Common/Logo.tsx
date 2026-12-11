import { Link } from "@tanstack/react-router"

import { cn } from "@/lib/utils"

interface IProps {
  variant?: "full" | "icon" | "app"
  className?: string
  asLink?: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** HeimPath mark on its own: the teal bar. */
function LogoIcon(props: Readonly<{ className?: string }>) {
  return (
    <span
      aria-label="HeimPath"
      role="img"
      className={cn("flex items-center justify-center", props.className)}
    >
      <span className="h-6 w-1.5 rounded-sm bg-primary [print-color-adjust:exact]" />
    </span>
  )
}

/** HeimPath logo: the teal bar and the wordmark in ink. */
function LogoFull(props: Readonly<{ className?: string }>) {
  return (
    <span className={cn("flex items-center gap-2", props.className)}>
      <span
        aria-hidden="true"
        className="h-6 w-1.5 rounded-sm bg-primary [print-color-adjust:exact]"
      />
      <span className="text-xl font-semibold tracking-tight text-foreground">
        HeimPath
      </span>
    </span>
  )
}

/** Compact logo for the app top bar: the same bar and wordmark, smaller. */
function LogoApp(props: Readonly<{ className?: string }>) {
  return (
    <span className={cn("flex items-center gap-2", props.className)}>
      <span
        aria-hidden="true"
        className="h-5 w-1.5 rounded-sm bg-primary [print-color-adjust:exact]"
      />
      <span className="text-base font-semibold tracking-[-0.01em] text-foreground">
        HeimPath
      </span>
    </span>
  )
}

/** Default component. Display HeimPath logo. */
function Logo(props: IProps) {
  const { variant = "full", className, asLink = true } = props

  const content =
    variant === "app" ? (
      <LogoApp className={className} />
    ) : variant === "full" ? (
      <LogoFull className={className} />
    ) : (
      <LogoIcon className={cn("h-8 w-8", className)} />
    )

  if (!asLink) {
    return content
  }

  return <Link to="/">{content}</Link>
}

/******************************************************************************
                              Export
******************************************************************************/

export { Logo }
