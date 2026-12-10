import { Link } from "@tanstack/react-router"
import { Home } from "lucide-react"

import { cn } from "@/lib/utils"

interface IProps {
  variant?: "full" | "icon" | "app"
  className?: string
  asLink?: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** HeimPath logo icon: an ink tile with a house and a teal base bar. */
function LogoIcon(props: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden rounded-md bg-foreground text-background",
        props.className,
      )}
    >
      <Home className="h-4 w-4" />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-1 bg-primary"
      />
    </div>
  )
}

/** HeimPath full logo: a teal bar and the wordmark in ink. */
function LogoFull(props: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", props.className)}>
      <span aria-hidden="true" className="h-6 w-1.5 rounded-sm bg-primary" />
      <span className="text-xl font-semibold tracking-tight text-foreground">
        HeimPath
      </span>
    </div>
  )
}

/** Compact app wordmark: a small ink tile with a teal bar, then the name. */
function LogoApp(props: Readonly<{ className?: string }>) {
  return (
    <span className={cn("flex items-center gap-2", props.className)}>
      <span
        aria-hidden="true"
        className="relative size-5 shrink-0 rounded-[5px] bg-foreground"
      >
        <span className="absolute inset-x-[5px] bottom-[5px] h-[3px] rounded-[1px] bg-primary" />
      </span>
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
