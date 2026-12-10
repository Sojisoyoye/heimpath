/**
 * Link to a saved evaluation: /evaluate?evaluation=<id>.
 *
 * The evaluate route reads the `evaluation` search param to open the saved
 * evaluation (agreed with the result-page redesign). Until its
 * validateSearch declares the param, the cast keeps the link typed.
 */

type EvaluateSearch = { price?: number }

/** Router link props that open the saved evaluation `id`. */
function savedEvaluationLink(id: string) {
  return {
    to: "/evaluate" as const,
    search: { evaluation: id } as EvaluateSearch,
  }
}

export { savedEvaluationLink }
