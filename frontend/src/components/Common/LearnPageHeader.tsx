import { PAGE_TITLE_CLASS } from "@/common/styles/typography"

/** Title and subtitle at the top of a Learn list page. */
function LearnPageHeader(props: Readonly<{ title: string; subtitle: string }>) {
  return (
    <header className="space-y-1.5">
      <h1 className={PAGE_TITLE_CLASS}>{props.title}</h1>
      <p className="text-muted-foreground">{props.subtitle}</p>
    </header>
  )
}

export { LearnPageHeader }
