/** Title and subtitle at the top of a Learn list page. */
function LearnPageHeader(props: Readonly<{ title: string; subtitle: string }>) {
  return (
    <header className="space-y-3">
      <h1 className="text-3xl font-bold tracking-tight">{props.title}</h1>
      <p className="text-lg text-muted-foreground">{props.subtitle}</p>
    </header>
  )
}

export { LearnPageHeader }
