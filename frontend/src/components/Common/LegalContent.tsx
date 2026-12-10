/**
 * Legal Content
 * Renders the legal pages' text (Terms, Privacy, Imprint) from the `legal`
 * translation namespace: sections of paragraphs and lists, with a few inline
 * tags for emphasis and links. One layout for every language, so the German
 * pages mirror the English ones section by section.
 *
 * Inline tags: <b>, <label> (bold list label), <mail> (mailto link),
 * <sellerMail> (mailto link in the withdrawal text), <imprint> (link to the
 * imprint), <site> (external https link) and <br/>.
 */

import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"

import { formatDate } from "@/common/utils/formatters"
import { LandingFooter } from "@/components/Landing/LandingFooter"
import { LandingHeader } from "@/components/Landing/LandingHeader"
import { getLocale } from "@/i18n"
import { publicPath } from "@/i18n/routing"
import { LegalSection } from "./LegalSection"

/******************************************************************************
                              Types
******************************************************************************/

/** The model withdrawal form in the terms. */
interface ILegalForm {
  testId: string
  title: string
  paragraphs: string[]
  fields: string[]
  note: string
}

/**
 * One block of a section: a paragraph (string), a bold lead-in line, a
 * bulleted list, a paragraph with a test id, or the withdrawal form.
 */
type LegalBlock =
  | string
  | { lead: string }
  | { list: string[] }
  | { testId: string; text: string }
  | { form: ILegalForm }

interface ILegalSectionCopy {
  title: string
  blocks: LegalBlock[]
}

/******************************************************************************
                              Constants
******************************************************************************/

const LINK_CLASS = "text-foreground underline underline-offset-4"

/** A <br/> or a non-nested <tag>text</tag>. */
const INLINE_TOKEN = /<br\/>|<(\w+)>(.*?)<\/\1>/g

/******************************************************************************
                              Functions
******************************************************************************/

/** The element for one inline tag; unknown tags render their text. */
function inlineElement(tag: string, text: string, key: number): ReactNode {
  switch (tag) {
    case "b":
      return <strong key={key}>{text}</strong>
    case "label":
      return (
        <span key={key} className="font-medium text-foreground">
          {text}
        </span>
      )
    case "mail":
      return (
        <a key={key} href={`mailto:${text}`} className={LINK_CLASS}>
          {text}
        </a>
      )
    case "sellerMail":
      return (
        <a key={key} href={`mailto:${text}`} className="underline">
          {text}
        </a>
      )
    case "imprint":
      return (
        <a
          key={key}
          href={publicPath("/imprint", getLocale())}
          className={LINK_CLASS}
        >
          {text}
        </a>
      )
    case "site":
      return (
        <a
          key={key}
          href={`https://${text}`}
          target="_blank"
          rel="noopener noreferrer"
          className={LINK_CLASS}
        >
          {text}
        </a>
      )
    default:
      return text
  }
}

/** Text with inline tags as React nodes. */
function richText(text: string): ReactNode[] {
  const nodes: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(INLINE_TOKEN)) {
    if (match.index > last) nodes.push(text.slice(last, match.index))
    const [token, tag, inner] = match
    nodes.push(
      tag ? inlineElement(tag, inner, match.index) : <br key={match.index} />,
    )
    last = match.index + token.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

/** A stable React key for a block: its text. */
function blockKey(block: LegalBlock): string {
  if (typeof block === "string") return block
  if ("lead" in block) return block.lead
  if ("list" in block) return block.list.join("\n")
  if ("form" in block) return block.form.testId
  return block.testId
}

/******************************************************************************
                              Components
******************************************************************************/

/** A bulleted list of rich-text items. */
function LegalList(props: Readonly<{ items: string[] }>) {
  return (
    <ul className="list-disc space-y-1 pl-6">
      {props.items.map((item) => (
        <li key={item}>{richText(item)}</li>
      ))}
    </ul>
  )
}

/** The model withdrawal form, boxed. */
function LegalFormBox(props: Readonly<{ form: ILegalForm }>) {
  const { form } = props
  return (
    <div className="rounded-md border p-4 text-sm" data-testid={form.testId}>
      <p className="font-semibold">{form.title}</p>
      {form.paragraphs.map((paragraph) => (
        <p key={paragraph} className="mt-2">
          {richText(paragraph)}
        </p>
      ))}
      <ul className="mt-2 list-none space-y-1">
        {form.fields.map((field) => (
          <li key={field}>{field}</li>
        ))}
      </ul>
      <p className="mt-2 text-muted-foreground">{form.note}</p>
    </div>
  )
}

/** One block of a section. */
function LegalBlockView(props: Readonly<{ block: LegalBlock }>) {
  const { block } = props
  if (typeof block === "string") return <p>{richText(block)}</p>
  if ("lead" in block) {
    return <p className="font-medium text-foreground">{richText(block.lead)}</p>
  }
  if ("list" in block) return <LegalList items={block.list} />
  if ("form" in block) return <LegalFormBox form={block.form} />
  return <p data-testid={block.testId}>{richText(block.text)}</p>
}

/** The blocks of a section, in order. */
function LegalBlocks(props: Readonly<{ blocks: LegalBlock[] }>) {
  return (
    <>
      {props.blocks.map((block) => (
        <LegalBlockView key={blockKey(block)} block={block} />
      ))}
    </>
  )
}

/** Sections that are only text blocks. */
function LegalSections(props: Readonly<{ sections: ILegalSectionCopy[] }>) {
  return (
    <>
      {props.sections.map((section) => (
        <LegalSection key={section.title} title={section.title}>
          <LegalBlocks blocks={section.blocks} />
        </LegalSection>
      ))}
    </>
  )
}

interface ILegalPageProps {
  title: string
  /** Line under the title, before the date (the imprint's legal basis). */
  subtitle?: string
  /** ISO date of the last revision, shown in the page's language. */
  lastUpdated: string
  children: ReactNode
}

/** Default component. Header, title, revision date, sections and footer. */
function LegalPage(props: Readonly<ILegalPageProps>) {
  const { title, subtitle, lastUpdated, children } = props
  const { t } = useTranslation("legal")
  return (
    <div className="flex min-h-svh flex-col">
      <LandingHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
          <h1 className={PAGE_TITLE_CLASS}>{title}</h1>
          {subtitle && (
            <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
          )}
          <p
            className={`${subtitle ? "mt-1" : "mt-2"} text-sm text-muted-foreground`}
          >
            {t("lastUpdated", { date: formatDate(lastUpdated) })}
          </p>

          <div className="mt-8 space-y-8">{children}</div>
        </div>
      </main>
      <LandingFooter />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export type { ILegalSectionCopy, LegalBlock }
export { LegalBlocks, LegalPage, LegalSections, richText }
