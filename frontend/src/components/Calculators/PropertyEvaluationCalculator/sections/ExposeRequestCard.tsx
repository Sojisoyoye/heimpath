/**
 * Exposé Request Card
 * Generates a polite German email asking the agent for the exposé and the
 * documents needed to evaluate an apartment properly. Nothing is sent from HeimPath:
 * the user copies the text or opens it in their own mail app.
 */

import { Check, Copy, Mail } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import useAuth from "@/hooks/useAuth"

interface IProps {
  address: string
  /** Pre-filled from an imported listing */
  defaultListing?: string
  defaultAgentName?: string
  className?: string
}

interface IEmailFields {
  listing: string
  agentName: string
  yourName: string
  yourPhone: string
  address: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const DOCUMENTS_DE = [
  "Energieausweis",
  "Teilungserklärung mit Gemeinschaftsordnung",
  "Protokolle der letzten drei Eigentümerversammlungen",
  "Aktueller Wirtschaftsplan und letzte Hausgeldabrechnung",
  "Höhe der Erhaltungsrücklage und ggf. beschlossene Sonderumlagen",
  "Grundriss und Wohnflächenberechnung",
  "Falls vermietet: Mietvertrag und aktuelle Miethöhe",
]

const DOCUMENTS_EN = [
  "Energy certificate",
  "Declaration of division with community rules",
  "Minutes of the last three owners' meetings",
  "Current budget and last service-charge statement",
  "Size of the repair fund and any agreed special levies",
  "Floor plan and living-space calculation",
  "If rented: lease and current rent",
]

/******************************************************************************
                              Functions
******************************************************************************/

/** Pull the listing ID out of an ImmoScout24 / Immowelt URL, if present. */
export function extractListingId(value: string): string {
  const trimmed = value.trim()
  const match = trimmed.match(/(?:expose|projekte?)\/(\d{5,})/i)
  if (match) return match[1]
  return /^\d{5,}$/.test(trimmed) ? trimmed : ""
}

/** Build the German email (subject + body). */
export function buildGermanEmail(f: IEmailFields): {
  subject: string
  body: string
} {
  const id = extractListingId(f.listing)
  const ref = [id && `Objekt-ID ${id}`, f.address].filter(Boolean).join(", ")
  const greeting = f.agentName
    ? `Guten Tag ${f.agentName},`
    : "Sehr geehrte Damen und Herren,"
  const link = f.listing && !id ? `\n${f.listing.trim()}\n` : ""

  const body = [
    greeting,
    "",
    `ich interessiere mich für die Eigentumswohnung${ref ? ` (${ref})` : ""} und bitte um Zusendung des vollständigen Exposés sowie folgender Unterlagen:${link}`,
    "",
    ...DOCUMENTS_DE.map((d) => `• ${d}`),
    "",
    "Gerne würde ich auch einen Besichtigungstermin vereinbaren.",
    "",
    "Mit freundlichen Grüßen",
    [f.yourName, f.yourPhone].filter(Boolean).join(" · ") || "[Ihr Name]",
  ].join("\n")

  return { subject: `Anfrage Exposé${ref ? ` – ${ref}` : ""}`, body }
}

/** English translation shown for reference only. */
export function buildEnglishPreview(f: IEmailFields): string {
  const id = extractListingId(f.listing)
  const ref = [id && `listing ${id}`, f.address].filter(Boolean).join(", ")
  return [
    f.agentName ? `Hello ${f.agentName},` : "Dear Sir or Madam,",
    "",
    `I am interested in the apartment${ref ? ` (${ref})` : ""} and would be grateful for the full exposé and the following documents:`,
    "",
    ...DOCUMENTS_EN.map((d) => `• ${d}`),
    "",
    "I would also like to arrange a viewing.",
    "",
    "Kind regards",
    [f.yourName, f.yourPhone].filter(Boolean).join(" · ") || "[Your name]",
  ].join("\n")
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Exposé / document request email generator. */
function ExposeRequestCard(props: IProps) {
  const { address, defaultListing, defaultAgentName, className } = props
  const { t } = useTranslation("evaluate")
  const { user } = useAuth()
  const [listing, setListing] = useState(defaultListing ?? "")
  const [agentName, setAgentName] = useState(defaultAgentName ?? "")
  const [agentEmail, setAgentEmail] = useState("")
  const [yourPhone, setYourPhone] = useState("")
  const [copied, setCopied] = useState(false)

  const fields: IEmailFields = {
    listing,
    agentName: agentName.trim(),
    yourName: user?.full_name ?? "",
    yourPhone: yourPhone.trim(),
    address: address.trim(),
  }
  const german = buildGermanEmail(fields)
  const english = buildEnglishPreview(fields)

  const mailto = `mailto:${encodeURIComponent(agentEmail.trim())}?subject=${encodeURIComponent(german.subject)}&body=${encodeURIComponent(german.body)}`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${german.subject}\n\n${german.body}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div
      className={cn("space-y-3", className)}
      data-testid="expose-request-card"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="exposeListing">{t("email.listingLabel")}</Label>
          <Input
            id="exposeListing"
            placeholder="https://www.immobilienscout24.de/expose/123456789"
            value={listing}
            onChange={(e) => setListing(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="exposeAgentName">{t("email.agentName")}</Label>
          <Input
            id="exposeAgentName"
            placeholder="Frau Müller"
            value={agentName}
            onChange={(e) => setAgentName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="exposeAgentEmail">{t("email.agentEmail")}</Label>
          <Input
            id="exposeAgentEmail"
            type="email"
            placeholder="makler@example.de"
            value={agentEmail}
            onChange={(e) => setAgentEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="exposePhone">{t("email.phone")}</Label>
          <Input
            id="exposePhone"
            type="tel"
            value={yourPhone}
            onChange={(e) => setYourPhone(e.target.value)}
          />
        </div>
      </div>

      <Tabs defaultValue="de">
        <TabsList>
          <TabsTrigger value="de">{t("email.tabGerman")}</TabsTrigger>
          <TabsTrigger value="en">{t("email.tabEnglish")}</TabsTrigger>
        </TabsList>
        <TabsContent value="de">
          <pre
            className="max-h-72 overflow-auto whitespace-pre-wrap rounded-md border p-3 font-sans text-sm"
            data-testid="expose-email-de"
          >
            <span className="font-medium">Betreff: {german.subject}</span>
            {"\n\n"}
            {german.body}
          </pre>
        </TabsContent>
        <TabsContent value="en">
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-md border p-3 font-sans text-sm text-muted-foreground">
            {english}
          </pre>
        </TabsContent>
      </Tabs>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={handleCopy}
          className="gap-2"
        >
          {copied ? (
            <Check className="h-4 w-4" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          {copied ? t("email.copied") : t("email.copy")}
        </Button>
        <Button type="button" variant="outline" asChild className="gap-2">
          <a href={mailto}>
            <Mail className="h-4 w-4" />
            {t("email.openMail")}
          </a>
        </Button>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ExposeRequestCard }
