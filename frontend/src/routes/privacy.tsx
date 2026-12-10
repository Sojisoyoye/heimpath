/**
 * Privacy Policy Page
 * Public legal page — accessible without authentication
 * GDPR-compliant privacy policy for EU users
 */

import { createFileRoute } from "@tanstack/react-router"

import { DOCUMENT_RETENTION_DAYS } from "@/common/constants/dataRetention"
import { seoMeta } from "@/common/seo"
import { LegalSection } from "@/components/Common/LegalSection"
import { LandingFooter } from "@/components/Landing/LandingFooter"
import { LandingHeader } from "@/components/Landing/LandingHeader"
import { IS_ANALYTICS_CONFIGURED } from "@/lib/analytics"
import { IS_TURNSTILE_CONFIGURED } from "@/lib/turnstile"

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
  head: () => ({
    ...seoMeta({
      title: "Privacy Policy - HeimPath",
      description:
        "HeimPath privacy policy. Learn how we collect, use, and protect your personal data in compliance with GDPR.",
      path: "/privacy",
    }),
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

const LAST_UPDATED = "December 10, 2026"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Privacy Policy page. */
function PrivacyPage() {
  return (
    <div className="flex min-h-svh flex-col">
      <LandingHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
          <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Last updated: {LAST_UPDATED}
          </p>

          <div className="mt-8 space-y-8">
            <LegalSection title="1. Data Controller">
              <p>
                The data controller responsible for processing your personal
                data is:
              </p>
              <p>
                HeimPath
                <br />
                Email:{" "}
                <a
                  href="mailto:privacy@heimpath.com"
                  className="text-foreground underline underline-offset-4"
                >
                  privacy@heimpath.com
                </a>
              </p>
              <p>
                For details about our company, please see our{" "}
                <a
                  href="/imprint"
                  className="text-foreground underline underline-offset-4"
                >
                  Imprint
                </a>
                .
              </p>
            </LegalSection>

            <LegalSection title="2. What Data We Collect">
              <p>We collect and process the following categories of data:</p>
              <p className="font-medium text-foreground">Account data</p>
              <ul className="list-disc space-y-1 pl-6">
                <li>
                  Email address, name, and password (hashed) when you create an
                  account
                </li>
                <li>
                  Profile information you provide (e.g., citizenship, property
                  preferences)
                </li>
              </ul>
              <p className="font-medium text-foreground">Usage data</p>
              <ul className="list-disc space-y-1 pl-6">
                <li>
                  Pages visited, features used, journey progress, and calculator
                  inputs
                </li>
                <li>
                  Device information (browser type, operating system, screen
                  resolution)
                </li>
                <li>IP address and approximate location (country/region)</li>
              </ul>
              <p className="font-medium text-foreground">Uploaded documents</p>
              <ul className="list-disc space-y-1 pl-6">
                <li>
                  Documents you upload for translation (e.g., purchase
                  agreements, rental contracts)
                </li>
                <li>
                  These may contain personal data of you and third parties
                  (e.g., names, addresses, ID and bank details of buyer and
                  seller) — please redact sensitive information before uploading
                  if you wish
                </li>
                <li>
                  Documents and their translations are deleted automatically
                  about {DOCUMENT_RETENTION_DAYS} days after upload (see section
                  6)
                </li>
              </ul>
              <p className="font-medium text-foreground">Payment data</p>
              <ul className="list-disc space-y-1 pl-6">
                <li>
                  Payment processing is handled by Stripe. We do not store your
                  credit card numbers
                </li>
                <li>
                  We receive transaction confirmations, pass and subscription
                  status, and billing email from Stripe
                </li>
              </ul>
            </LegalSection>

            <LegalSection title="3. Legal Basis for Processing">
              <p>
                We process your data under the following legal bases (GDPR Art.
                6):
              </p>
              <ul className="list-disc space-y-1 pl-6">
                <li>
                  <span className="font-medium text-foreground">
                    Contract performance (Art. 6(1)(b)):
                  </span>{" "}
                  Processing necessary to provide our services (account
                  management, journey tracking, calculations, document
                  translation)
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Legitimate interest (Art. 6(1)(f)):
                  </span>{" "}
                  Analytics and error monitoring to improve our services, fraud
                  prevention, and security
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Consent (Art. 6(1)(a)):
                  </span>{" "}
                  Marketing communications (you can withdraw consent at any
                  time)
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Legal obligation (Art. 6(1)(c)):
                  </span>{" "}
                  Retention of billing records as required by German tax law
                </li>
              </ul>
            </LegalSection>

            <LegalSection title="4. Third-Party Services">
              {/* TODO(founder): confirm a signed AVV/DPA exists with every
                  processor below, and keep docs/compliance/ai-processing.md
                  in sync. */}
              <p>
                We use the following third-party processors. Where required, we
                conclude data processing agreements
                (Auftragsverarbeitungsvertrag / AVV) under Art. 28 GDPR with
                them:
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th
                        scope="col"
                        className="pb-2 pr-4 font-semibold text-foreground"
                      >
                        Service
                      </th>
                      <th
                        scope="col"
                        className="pb-2 pr-4 font-semibold text-foreground"
                      >
                        Purpose
                      </th>
                      <th
                        scope="col"
                        className="pb-2 font-semibold text-foreground"
                      >
                        Data shared
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    <tr>
                      <td className="py-2 pr-4">Hetzner Online GmbH</td>
                      <td className="py-2 pr-4">Backend hosting (VPS)</td>
                      <td className="py-2">
                        All platform data, uploaded documents
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-4">Vercel Inc.</td>
                      <td className="py-2 pr-4">Frontend hosting</td>
                      <td className="py-2">
                        Access logs (IP address, user-agent, request metadata)
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-4">Anthropic PBC</td>
                      <td className="py-2 pr-4">
                        AI translation and analysis of uploaded documents
                        (Claude API)
                      </td>
                      <td className="py-2">
                        Text extracted from uploaded documents
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-4">Stripe</td>
                      <td className="py-2 pr-4">Payment processing</td>
                      <td className="py-2">
                        Email, subscription plan, payment details
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-4">Resend</td>
                      <td className="py-2 pr-4">Transactional emails</td>
                      <td className="py-2">Email address, name</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-4">Sentry</td>
                      <td className="py-2 pr-4">Error monitoring</td>
                      <td className="py-2">
                        Error logs, device info, IP address
                      </td>
                    </tr>
                    {IS_TURNSTILE_CONFIGURED && (
                      <tr>
                        <td className="py-2 pr-4">Cloudflare (Turnstile)</td>
                        <td className="py-2 pr-4">
                          Bot check on the signup form
                        </td>
                        <td className="py-2">
                          IP address, browser and device details
                        </td>
                      </tr>
                    )}
                    {IS_ANALYTICS_CONFIGURED && (
                      <tr>
                        <td className="py-2 pr-4">Umami Software, Inc.</td>
                        <td className="py-2 pr-4">
                          Cookieless website analytics (Umami Cloud, EU region)
                        </td>
                        <td className="py-2">
                          Page type, hostname, referring domain, browser and
                          device details, IP address (used transiently, not
                          stored; see section 5)
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <p>
                Text extracted from uploaded documents is sent to Anthropic only
                to generate the translation and analysis you request, via
                Anthropic&apos;s commercial API.
                {/* TODO(founder): once confirmed in writing, state whether
                    customer content is excluded from model training, whether
                    zero data retention is enabled for our API account, and the
                    retention period on Anthropic's side. Do not publish these
                    claims before they are verified. */}
              </p>
              <p>
                Our backend and your uploaded documents are hosted by Hetzner in
                the EU. Some processors (Anthropic, Vercel, Stripe, Sentry and
                Resend) are based in the United States.
                {IS_TURNSTILE_CONFIGURED &&
                  " Cloudflare, which runs the bot check on signup, is also based in the United States."}
                {IS_ANALYTICS_CONFIGURED &&
                  " Umami Software, Inc. is also based in the United States, but our analytics data is hosted in its EU region."}{" "}
                Transfers to them rely on the EU&ndash;US Data Privacy Framework
                adequacy decision where the provider is certified, and otherwise
                on Standard Contractual Clauses approved by the European
                Commission (Art. 45 and 46 GDPR).
                {/* TODO(founder): verify each provider's DPF certification and
                    the Hetzner data centre location. */}
              </p>
            </LegalSection>

            <LegalSection title="5. Cookies and Tracking">
              <p>
                We use essential cookies required for the platform to function
                (e.g., authentication tokens, session management). These do not
                require consent under the ePrivacy Directive.
              </p>
              {/* Rendered only when this build has analytics configured
                  (VITE_UMAMI_*), so the policy matches what the site does.
                  TODO(legal-review): confirm this section with counsel:
                  - Art. 6(1)(f) GDPR as legal basis and the view that no
                    consent is needed under §25 TDDDG. The script reads screen
                    size and language and checks a localStorage opt-out flag
                    ("umami.disabled"), but writes nothing.
                  - Visitor hash: Umami hashes IP + user agent + a server salt.
                    In Umami's source the salt rotates monthly by default;
                    confirm the rotation Umami Cloud uses before publishing a
                    period. Umami derives country, region and city from the IP
                    and says it does not store the IP.
                  - AVV/DPA with Umami Software, Inc. and the EU region. */}
              {IS_ANALYTICS_CONFIGURED && (
                <>
                  <p>
                    We use Umami, a cookieless web analytics service by Umami
                    Software, Inc., to understand how our website is used. Our
                    analytics data is hosted in Umami&apos;s EU region. Umami
                    sets no cookies and does not store identifiers on your
                    device. We therefore consider that no consent is required
                    under &sect;25 TDDDG (formerly TTDSG). Umami does not build
                    a profile of you or follow you across other websites.
                  </p>
                  <p>
                    For each page view, Umami receives the page address and page
                    title, both replaced in your browser by a generic page type
                    (for example &quot;/journeys/$journeyId&quot;), so IDs,
                    share links, tokens and query strings are never sent. It
                    also receives our website&apos;s hostname, the domain of the
                    referring website, your browser, operating system, device
                    type, screen size and language. Your IP address is used,
                    together with your browser&apos;s user agent and a regularly
                    rotating salt, to compute an anonymous visitor hash, and to
                    derive your approximate location (country, region and city).
                    The IP address itself is not stored.
                  </p>
                  <p>
                    We also count a few anonymous actions, such as using a
                    calculator or completing sign-up, without personal data such
                    as your name, email address or account ID. If your browser
                    sends a Do Not Track or Global Privacy Control signal, the
                    analytics script is not loaded at all. The legal basis is
                    our legitimate interest in improving our website (Art.
                    6(1)(f) GDPR).
                  </p>
                </>
              )}
              <p>
                We do not use advertising trackers or third-party analytics
                cookies. If this changes, we will ask for your consent first and
                update this policy.
              </p>
            </LegalSection>

            <LegalSection title="6. Data Retention">
              <ul className="list-disc space-y-1 pl-6">
                <li>
                  <span className="font-medium text-foreground">
                    Account data:
                  </span>{" "}
                  Retained while your account is active. Deleted within 30 days
                  of account deletion.
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Uploaded documents:
                  </span>{" "}
                  The file, extracted text and translation are deleted
                  automatically within 24 hours after the{" "}
                  {DOCUMENT_RETENTION_DAYS}
                  -day retention period ends. You can delete a document earlier
                  at any time; account deletion also removes all documents and
                  their stored files.
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Contract analyses:
                  </span>{" "}
                  The uploaded PDF or pasted text is not retained after the
                  analysis, and the original filename is not stored. The
                  resulting analysis (including quoted clause excerpts) is
                  deleted automatically within 24 hours after the{" "}
                  {DOCUMENT_RETENTION_DAYS}-day retention period ends. You can
                  delete an analysis earlier at any time, which also disables
                  any share link you created for it.
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Billing records:
                  </span>{" "}
                  Retained for 10 years as required by German tax law (AO
                  &sect;147). Pass purchase records (date, amount and Stripe
                  payment references) are kept for this period after account
                  deletion, detached from your account.
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Error logs:
                  </span>{" "}
                  Retained for 90 days, then automatically purged.
                </li>
              </ul>
            </LegalSection>

            <LegalSection title="7. Calculation Share Links">
              <p>
                Saved calculations (hidden costs, mortgage eligibility, GmbH vs.
                private comparisons and property evaluations) are private. A
                share link exists only if you create one with the &ldquo;Create
                share link&rdquo; button; saving never creates one.
              </p>
              <ul className="list-disc space-y-1 pl-6">
                <li>
                  Anyone with the link can open a read-only page without an
                  account. It shows the calculation&rsquo;s name and results,
                  never your name, email or other account details. For mortgage
                  eligibility it shows only the overall score, the likelihood
                  and the maximum loan estimate as a &euro;50k range, not your
                  income, debts, SCHUFA rating, residency, employment, score
                  breakdown or document checklist. For ownership comparisons it
                  shows only relative results (the recommendation, the advantage
                  in percent and the breakeven year), no euro amounts and none
                  of your inputs. For property evaluations it shows the
                  property&rsquo;s figures before tax, not the address, your
                  income, your tax rate or any after-tax result. The text next
                  to the button lists what each link shows.
                </li>
                <li>
                  You can stop sharing at any time with &ldquo;Stop
                  sharing&rdquo;. The old link stops working immediately.
                </li>
                <li>
                  Deleting the calculation (or your account) also removes its
                  share link.
                </li>
                <li>
                  Shared pages are marked so that search engines do not index
                  them.
                </li>
              </ul>
            </LegalSection>

            <LegalSection title="8. Checklist and Email Tips">
              <p>
                If you request our buying checklist, we store your email
                address, the page you signed up on, any campaign parameters in
                the link you followed (utm_source, utm_medium, utm_campaign),
                the consent wording you agreed to and the times you agreed and
                confirmed.
              </p>
              <ul className="list-disc space-y-1 pl-6">
                <li>
                  Purpose: to send you the checklist and occasional emails with
                  tips for buying property in Germany. After you confirm, we
                  send five tips emails over about three weeks (purchase costs,
                  mortgages, the Notar appointment, hidden costs of a flat and
                  what the HeimPath Pass includes). The series stops when you
                  unsubscribe or once your account holds a HeimPath Pass.
                </li>
                <li>
                  Links in these emails carry campaign parameters (utm_source,
                  utm_medium, utm_campaign, utm_content) so we can see which
                  emails lead people to our site.
                </li>
                <li>
                  Legal basis: your consent (Art. 6(1)(a) GDPR), confirmed by
                  the link in our confirmation email (double opt-in). We send
                  nothing else until you confirm.
                </li>
                <li>
                  Every email has a one-click unsubscribe link. After you
                  unsubscribe we keep only your address, the consent record and
                  the unsubscribe date, as proof of consent and so we do not
                  email you again by mistake.
                </li>
                <li>
                  If you later create a HeimPath account with the same address,
                  we link the two so we know you already have the checklist.
                </li>
                <li>
                  Emails are sent through Resend, our email provider (section
                  4). You can ask us to delete your data at any time (section
                  9).
                </li>
              </ul>
            </LegalSection>

            <LegalSection title="9. Your Rights (GDPR)">
              <p>
                Under the General Data Protection Regulation, you have the
                following rights:
              </p>
              <ul className="list-disc space-y-1 pl-6">
                <li>
                  <span className="font-medium text-foreground">
                    Right of access (Art. 15):
                  </span>{" "}
                  Request a copy of all personal data we hold about you
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Right to rectification (Art. 16):
                  </span>{" "}
                  Correct inaccurate personal data
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Right to erasure (Art. 17):
                  </span>{" "}
                  Request deletion of your personal data (&quot;right to be
                  forgotten&quot;)
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Right to restrict processing (Art. 18):
                  </span>{" "}
                  Limit how we use your data
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Right to data portability (Art. 20):
                  </span>{" "}
                  Receive your data in a machine-readable format
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Right to object (Art. 21):
                  </span>{" "}
                  Object to processing based on legitimate interest
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Right to withdraw consent (Art. 7(3)):
                  </span>{" "}
                  Withdraw consent for marketing communications at any time
                </li>
              </ul>
              <p>
                To exercise any of these rights, contact us at{" "}
                <a
                  href="mailto:privacy@heimpath.com"
                  className="text-foreground underline underline-offset-4"
                >
                  privacy@heimpath.com
                </a>
                . We will respond within 30 days.
              </p>
            </LegalSection>

            <LegalSection title="10. Right to Lodge a Complaint">
              <p>
                You have the right to lodge a complaint with a data protection
                supervisory authority. In Germany, you can contact:
              </p>
              <p>
                Berliner Beauftragte für Datenschutz und Informationsfreiheit
                <br />
                Friedrichstr. 219, 10969 Berlin
                <br />
                <a
                  href="https://www.datenschutz-berlin.de"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-foreground underline underline-offset-4"
                >
                  www.datenschutz-berlin.de
                </a>
              </p>
            </LegalSection>

            <LegalSection title="11. Changes to This Policy">
              <p>
                We may update this Privacy Policy from time to time. We will
                notify registered users of material changes via email at least
                14 days before the changes take effect. The &quot;Last
                updated&quot; date at the top of this page indicates the most
                recent revision.
              </p>
            </LegalSection>

            <LegalSection title="12. Contact">
              <p>
                For privacy-related inquiries, please contact us at{" "}
                <a
                  href="mailto:privacy@heimpath.com"
                  className="text-foreground underline underline-offset-4"
                >
                  privacy@heimpath.com
                </a>
                .
              </p>
            </LegalSection>
          </div>
        </div>
      </main>
      <LandingFooter />
    </div>
  )
}
