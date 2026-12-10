/**
 * Cover Letter Generator Component
 * Generates a formal landlord cover letter (Anschreiben) from user-provided details
 */

import { Check, ClipboardCopy, FileText } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import useAuth from "@/hooks/useAuth"
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard"

/******************************************************************************
                              Constants
******************************************************************************/

type Language = "en" | "de"

interface IFormFields {
  profession: string
  income: string
  moveInDate: string
  householdSize: string
  letterText: string
}

const INITIAL_FIELDS: IFormFields = {
  profession: "",
  income: "",
  moveInDate: "",
  householdSize: "",
  letterText: "",
}

function buildLetter(
  lang: Language,
  name: string,
  profession: string,
  income: string,
  moveInDate: string,
  householdSize: string,
): string {
  if (lang === "de") {
    return `Sehr geehrte Damen und Herren,

mein Name ist ${name}. Ich bin als ${profession} tätig und verfüge über ein monatliches Nettoeinkommen von ${income} EUR. Ich suche derzeit eine Mietwohnung und würde gerne zum ${moveInDate} einziehen.

Mein Haushalt besteht aus ${householdSize} Person(en). Ich bin ein zuverlässiger, ordentlicher und rücksichtsvoller Mieter, der die Miete stets pünktlich zahlt.

Über die Möglichkeit eines Besichtigungstermins würde ich mich sehr freuen. Für weitere Informationen stehe ich Ihnen jederzeit gerne zur Verfügung.

Mit freundlichen Grüßen,
${name}`
  }

  return `Dear Landlord / Ladies and Gentlemen,

My name is ${name}. I am a ${profession} with a net monthly income of ${income} EUR. I am currently looking for a rental apartment and would like to move in on ${moveInDate}.

My household consists of ${householdSize} person(s). I am a reliable, tidy, and considerate tenant who always pays rent on time.

I would be delighted to arrange a viewing at your earliest convenience. Please feel free to contact me for any further information.

Yours sincerely,
${name}`
}

/******************************************************************************
                              Components
******************************************************************************/

function CoverLetterGenerator() {
  const { t } = useTranslation("stepTools")
  const { user } = useAuth()
  const [copiedText, copy] = useCopyToClipboard()

  const [fields, setFields] = useState<IFormFields>(INITIAL_FIELDS)
  const [language, setLanguage] = useState<Language>("en")

  const updateField = (key: keyof IFormFields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }))
  }

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang)
    // Clear letter so user knows they need to regenerate in the new language
    setFields((prev) => ({ ...prev, letterText: "" }))
  }

  const handleGenerate = () => {
    const name = user?.full_name?.trim() || "[Your Name]"
    const displayProfession = fields.profession || "[Profession]"
    const displayIncome = fields.income || "[Net Monthly Income]"
    const displayMoveInDate = fields.moveInDate || "[Move-in Date]"
    const displayHouseholdSize = fields.householdSize || "[Household Size]"

    const text = buildLetter(
      language,
      name,
      displayProfession,
      displayIncome,
      displayMoveInDate,
      displayHouseholdSize,
    )

    setFields((prev) => ({ ...prev, letterText: text }))
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-primary" />
            <CardTitle className="text-base">
              {t("coverLetter.title")}
            </CardTitle>
          </div>
          <div className="flex items-center gap-0.5 rounded-md border p-0.5">
            <button
              type="button"
              onClick={() => handleLanguageChange("en")}
              className={cn(
                "rounded px-2 py-0.5 text-xs font-medium transition-all",
                language === "en"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => handleLanguageChange("de")}
              className={cn(
                "rounded px-2 py-0.5 text-xs font-medium transition-all",
                language === "de"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              DE
            </button>
          </div>
        </div>
        <CardDescription>{t("coverLetter.description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="cl-profession" className="text-xs">
              {t("coverLetter.profession")}
            </Label>
            <Input
              id="cl-profession"
              placeholder={t("coverLetter.professionPlaceholder")}
              value={fields.profession}
              onChange={(e) => updateField("profession", e.target.value)}
              className="h-8 text-sm"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cl-income" className="text-xs">
              {t("coverLetter.income")}
            </Label>
            <Input
              id="cl-income"
              placeholder={t("coverLetter.incomePlaceholder")}
              value={fields.income}
              onChange={(e) => updateField("income", e.target.value)}
              className="h-8 text-sm"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cl-move-in" className="text-xs">
              {t("coverLetter.moveIn")}
            </Label>
            <Input
              id="cl-move-in"
              placeholder={t("coverLetter.moveInPlaceholder")}
              value={fields.moveInDate}
              onChange={(e) => updateField("moveInDate", e.target.value)}
              className="h-8 text-sm"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cl-household" className="text-xs">
              {t("coverLetter.household")}
            </Label>
            <Input
              id="cl-household"
              placeholder={t("coverLetter.householdPlaceholder")}
              value={fields.householdSize}
              onChange={(e) => updateField("householdSize", e.target.value)}
              className="h-8 text-sm"
            />
          </div>
        </div>

        <Button onClick={handleGenerate} size="sm" className="w-full">
          {t("coverLetter.generate")}
        </Button>

        <Textarea
          value={fields.letterText}
          onChange={(e) => updateField("letterText", e.target.value)}
          placeholder={t("coverLetter.placeholder")}
          className="min-h-[220px] resize-y text-sm"
        />

        <Button
          variant="outline"
          size="sm"
          onClick={() => copy(fields.letterText)}
          disabled={!fields.letterText}
          className="w-full"
        >
          {copiedText === fields.letterText && copiedText !== null ? (
            <>
              <Check className="mr-1.5 h-3.5 w-3.5" />
              {t("coverLetter.copied")}
            </>
          ) : (
            <>
              <ClipboardCopy className="mr-1.5 h-3.5 w-3.5" />
              {t("coverLetter.copy")}
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CoverLetterGenerator }
