/**
 * Contact Page
 * Public contact form. Besides email, it is the Impressum's second fast,
 * direct contact channel (§5 Abs. 1 Nr. 2 DDG), so it must work without an
 * account. Messages go to the support inbox; nothing is stored.
 */

import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ContactService } from "@/client"
import { LEGAL_ENTITY } from "@/common/constants/legalEntity"
import { seoMeta } from "@/common/seo"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { TurnstileWidget } from "@/components/Auth"
import { LandingFooter } from "@/components/Landing/LandingFooter"
import { LandingHeader } from "@/components/Landing/LandingHeader"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { LoadingButton } from "@/components/ui/loading-button"
import { Textarea } from "@/components/ui/textarea"
import useCustomToast from "@/hooks/useCustomToast"
import { i18next } from "@/i18n"
import { IS_TURNSTILE_CONFIGURED } from "@/lib/turnstile"
import { handleError } from "@/utils"

/******************************************************************************
                              Constants
******************************************************************************/

const MESSAGE_MIN = 10
const MESSAGE_MAX = 5000

const formSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: () => i18next.t("legal:contactPage.validation.name") })
    .max(100),
  email: z
    .string()
    .min(1, { error: () => i18next.t("legal:contactPage.validation.email") })
    .email({ error: () => i18next.t("legal:contactPage.validation.email") }),
  message: z
    .string()
    .trim()
    .min(MESSAGE_MIN, {
      error: () => i18next.t("legal:contactPage.validation.messageShort"),
    })
    .max(MESSAGE_MAX, {
      error: () => i18next.t("legal:contactPage.validation.messageLong"),
    }),
})

type FormData = z.infer<typeof formSchema>

const LINK_CLASS = "text-foreground underline underline-offset-4"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/contact")({
  component: ContactPage,
  head: () => ({
    ...seoMeta({
      title: i18next.t("legal:contactPage.meta.title"),
      description: i18next.t("legal:contactPage.meta.description"),
      path: "/contact",
    }),
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** The form, or a thank-you note once the message was sent. */
function ContactForm() {
  const { t } = useTranslation("legal")
  const { showErrorToast } = useCustomToast()
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    mode: "onBlur",
    defaultValues: { name: "", email: "", message: "" },
  })

  // Bot check (Cloudflare Turnstile). A token can be used once, so a failed
  // send asks for a new one via resetKey.
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [turnstileResetKey, setTurnstileResetKey] = useState(0)
  const [captchaWaiting, setCaptchaWaiting] = useState(false)

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      ContactService.sendContactMessage({
        requestBody: data,
        xTurnstileToken: turnstileToken ?? undefined,
      }),
    onError: (err) => {
      handleError.call(showErrorToast, err)
      if (IS_TURNSTILE_CONFIGURED) setTurnstileResetKey((key) => key + 1)
    },
  })

  const onSubmit = (data: FormData) => {
    if (mutation.isPending) return
    if (IS_TURNSTILE_CONFIGURED && !turnstileToken) {
      setCaptchaWaiting(true)
      return
    }
    mutation.mutate(data)
  }

  if (mutation.isSuccess) {
    return (
      <output
        data-testid="contact-success"
        className="block rounded-lg border bg-muted/40 p-4 text-sm"
      >
        {t("contactPage.success")}
      </output>
    )
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("contactPage.fields.name")}</FormLabel>
              <FormControl>
                <Input
                  data-testid="contact-name"
                  autoComplete="name"
                  {...field}
                />
              </FormControl>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("contactPage.fields.email")}</FormLabel>
              <FormControl>
                <Input
                  data-testid="contact-email"
                  type="email"
                  autoComplete="email"
                  {...field}
                />
              </FormControl>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="message"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("contactPage.fields.message")}</FormLabel>
              <FormControl>
                <Textarea
                  data-testid="contact-message"
                  rows={6}
                  maxLength={MESSAGE_MAX}
                  {...field}
                />
              </FormControl>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />

        {IS_TURNSTILE_CONFIGURED && (
          <TurnstileWidget
            onToken={(token) => {
              setTurnstileToken(token)
              if (token) setCaptchaWaiting(false)
            }}
            resetKey={turnstileResetKey}
          />
        )}

        <LoadingButton
          type="submit"
          data-testid="contact-submit"
          className="h-10 w-full sm:w-auto sm:self-start"
          loading={mutation.isPending}
        >
          {t("contactPage.submit")}
        </LoadingButton>

        {captchaWaiting && (
          <p role="alert" className="text-xs text-destructive">
            {t("contactPage.captchaWaiting")}
          </p>
        )}

        <p className="text-xs text-muted-foreground">
          {t("contactPage.privacyNote")}
        </p>
      </form>
    </Form>
  )
}

/** Default component. Contact page. */
function ContactPage() {
  const { t } = useTranslation("legal")
  return (
    <div className="flex min-h-svh flex-col">
      <LandingHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-xl px-4 py-12 md:px-6">
          <h1 className={PAGE_TITLE_CLASS}>{t("contactPage.title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("contactPage.intro")}{" "}
            <a href={`mailto:${LEGAL_ENTITY.email}`} className={LINK_CLASS}>
              {LEGAL_ENTITY.email}
            </a>
          </p>
          <div className="mt-8">
            <ContactForm />
          </div>
        </div>
      </main>
      <LandingFooter />
    </div>
  )
}
