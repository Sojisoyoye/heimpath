/**
 * Estimate Tile
 * A single labelled loan estimate.
 */

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  label: string
  value: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Bordered label/value tile. */
function EstimateTile(props: Readonly<IProps>) {
  const { label, value } = props

  return (
    <div className="rounded-lg border p-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { EstimateTile }
