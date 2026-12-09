/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  data: object
}

/******************************************************************************
                              Components
******************************************************************************/

/**
 * Inline JSON-LD block. Rendered in the body so the prerendered HTML carries
 * it (Google reads JSON-LD anywhere in the document). "<" is escaped so no
 * content can close the script element early.
 */
function JsonLd(props: Readonly<IProps>) {
  const json = JSON.stringify(props.data).replace(/</g, "\\u003c")

  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: static, escaped JSON-LD built from our own constants
      dangerouslySetInnerHTML={{ __html: json }}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { JsonLd }
