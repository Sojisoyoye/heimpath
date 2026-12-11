/******************************************************************************
                              Types
******************************************************************************/

interface IProcessStep {
  title: string
  duration: string
  description: string
}

interface IProps {
  steps: IProcessStep[]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Numbered steps: "1. Title (duration): description". */
function ProcessStepList(props: Readonly<IProps>) {
  return (
    <ul className="space-y-2">
      {props.steps.map((s, i) => (
        <li key={s.title}>
          <span className="font-medium">
            {i + 1}. {s.title} ({s.duration}):
          </span>{" "}
          <span className="text-muted-foreground">{s.description}</span>
        </li>
      ))}
    </ul>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export type { IProcessStep }
export { ProcessStepList }
