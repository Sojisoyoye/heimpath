/** Small red dot before a high-risk count. Decorative: the text next to it
 * ("1 high risk") carries the meaning. */
function RiskDot() {
  return (
    <span
      aria-hidden="true"
      className="mr-1.5 inline-block size-1.5 rounded-full bg-destructive align-[2px]"
    />
  )
}

export { RiskDot }
