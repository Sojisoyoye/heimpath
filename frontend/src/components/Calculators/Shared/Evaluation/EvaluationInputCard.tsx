/**
 * Evaluation Input Card
 * Mini card for a single input of a shared property evaluation.
 */

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Label and value of one input. */
function EvaluationInputCard(props: { label: string; value: string }) {
  const { label, value } = props

  return (
    <div className="rounded-md border p-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium text-sm">{value}</p>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { EvaluationInputCard }
