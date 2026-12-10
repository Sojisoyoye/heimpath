/**
 * Option Select
 * A full-width select over a fixed list of option values, each shown with
 * its own (translated) label.
 */

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps<T extends string> {
  id: string
  /** The chosen value, or "" while nothing is chosen. */
  value: T | ""
  onChange: (value: T) => void
  options: readonly T[]
  /** Display label of an option. */
  getLabel: (option: T) => string
  placeholder?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Select with one item per option value. */
function OptionSelect<T extends string>(props: Readonly<IProps<T>>) {
  const { id, value, onChange, options, getLabel, placeholder } = props

  return (
    <Select value={value} onValueChange={(v) => onChange(v as T)}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {getLabel(option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { OptionSelect }
