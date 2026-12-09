/**
 * Shared Field Grid
 * Read-only label/value grid for the inputs of a shared calculation.
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

/******************************************************************************
                              Types
******************************************************************************/

export interface ISharedField {
  label: string
  value: string
}

interface IProps {
  title: string
  fields: ISharedField[]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Card with a definition list of input values. */
function SharedFieldGrid(props: Readonly<IProps>) {
  const { title, fields } = props

  return (
    <Card>
      <CardHeader className="py-3">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {fields.map((field) => (
            <div key={field.label} className="rounded-md border p-2">
              <dt className="text-xs text-muted-foreground">{field.label}</dt>
              <dd className="text-sm font-medium">{field.value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedFieldGrid }
