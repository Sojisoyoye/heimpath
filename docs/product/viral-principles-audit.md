# Viral-principles audit: every page, email and share image

Task #322, subtask 1. Audited on 2026-12-09 against `origin/main` @ `441020e`.
This document is the source of truth for subtasks 2–9. Line numbers refer to that commit.

## 1. Intro

**Purpose.** Check every screen of HeimPath (public site, logged-in app, emails, share
images) against the 32 principles. For each one, list what to change, who owns the change
and how urgent it is. Where a principle conflicts with German law or a founder decision, the
law or the decision wins.

**Scope.** All 50 files in `frontend/src/routes`, the landing sections, backend email
templates, and OG/share metadata. Sections hidden by MVP flags
(`frontend/src/common/constants/features.ts`) are listed in §2.8 but are not redesigned.

### 1.1 The 32 principles (numbered as in task #322)

| # | Principle | # | Principle |
|---|---|---|---|
| 1 | No free plan | 17 | Memorable headline |
| 2 | Three colours: black text, white background, one action colour | 18 | Emotional headline |
| 3 | Numbers, not adjectives | 19 | Show something never seen before |
| 4 | Footer people want to share | 20 | Hero sells on its own |
| 5 | OG image works as a thumbnail | 21 | Empathy before selling |
| 6 | One idea per screen | 22 | One primary CTA per screen |
| 7 | Headline a fifth-grader understands | 23 | Memorable name |
| 8 | Hard paywall | 24 | Sell the outcome, not the tool |
| 9 | Copy only the founder could write | 25 | Try before buying |
| 10 | Show the product before explaining it | 26 | No weak words ("most", "many", "best", "easy"…) |
| 11 | Do one thing | 27 | No subscription |
| 12 | Three tiers (Good / Better / Best) | 28 | CTA says what happens next |
| 13 | Ride a wave (AI property analysis, rates, expat migration) | 29 | Testimonials before traffic (real only) |
| 14 | Customer language | 30 | Describe it in under 10 words |
| 15 | Founder visible (video or screen recording) | 31 | Comparison against competitors |
| 16 | "Pricing" in the header | 32 | Priced above competitors |

### 1.2 Decisions (final)

| Ref | Topic | Founder's final choice | Principles applied / not applied |
|---|---|---|---|
| a | Free plan vs try-before-buy | **No free account tier.** Saving evaluations and `/evaluate` need a pass (`FREE_SAVED_EVALUATION_LIMIT` → 0). Public `/tools` calculators, laws, glossary and articles stay free and need no login. They are the try-before-buy and SEO layer. Lead magnet (#315) and drip (#316) stay as marketing for non-payers. | 1, 8, 25 applied |
| b | Tiers and subscription | **One one-time pass: Buyer Pass, EUR 89 for 12 months.** No tiers and no subscription. Existing EUR 19 and EUR 39 subscribers are grandfathered. Built in #312 (in progress, not merged). | 27 applied. **12 (Good/Better/Best) consciously not applied: founder decision 2026-12-09.** 32: open question (§5) |
| c | Colours | Black text, white background, one action colour (teal `--primary`) used only for the primary or buy CTA. Status uses icon + text. **The only exception is one muted red** for destructive actions and high-risk flags. Charts use greyscale plus the action colour. | 2 applied with one exception |
| d | Claims and comparisons | Every number and comparative claim must be true, verifiable and sourced from `marketing.json` (#311), with a `source` field per metric. Comparison tables compare objective, like-for-like features only. | 3, 26, 31 limited by UWG |
| e | Testimonials and founder video | Founder supplies real testimonials (#320) and the video. No illustrative content. | 15, 29 blocked on founder input |

### 1.3 Legal constraints that override the principles

| Law | What it means for this work | Elements that must stay |
|---|---|---|
| **UWG §5** (misleading claims) | No unsourced numbers ("thousands", "2 minutes", "€10k–€25k"). No features we don't sell (hidden flags). No "free" wording once the free tier is gone. | — |
| **UWG §6** (comparative advertising) | Comparisons with a competitor or a group of competitors (e.g. "German Broker") must be objective, verifiable and like-for-like. Date and source each cell. | — |
| **RDG §2 / StBerG** | Calculator, law, contract and tax output must carry the disclaimer. | `LegalDisclaimer` (`frontend/src/components/Common/LegalDisclaimer.tsx`, copy in `common/constants/legalDisclaimer.ts`) on: landing calculators and sample clause, `/tools/*`, `/calculators`, `/evaluate`, journey evaluation, shared evaluation, law and article detail. It may be restyled (subtask 3) but never removed or made dismissible. |
| **DDG §5** (Impressum) | Imprint reachable in one click from every page. | `Imprint` link in `LandingFooter.tsx:37` and `Common/Footer.tsx:11` (app and auth pages). Recommendation: add an Imprint link and the postal address to the email footers (§2.9). |
| **GDPR / TTDSG §25** | No non-essential cookies today (privacy.tsx:277–287), so no consent banner is needed. If #313 adds Umami it must stay cookieless, or a consent banner becomes mandatory. Share links and OG cards must not expose the address or personal data by default. | Privacy and Terms links on signup (`signup.tsx:287,294`). Unsubscribe link in notification and digest emails. `/unsubscribe` route. |
| **BGB §312j(3)** (button solution) | The checkout button must state clearly that the user is paying, e.g. "Buy now – EUR 89". This fits principle 28. | — |
| **BGB §356(5)** (withdrawal, digital content) | Immediate access requires the buyer's explicit consent and acknowledgement that they lose the right of withdrawal. Add both to #312 checkout. | — |
| **PAngV** | Show the total price including VAT ("EUR 89 incl. VAT, one-time, 12 months"). | — |

## 2. Page-by-page audit

Legend: **Owner** = #322 subtask (2 copy, 3 colour, 4 one idea/CTA, 5 pricing/paywall,
6 demo, 7 share/OG, 8 trust, 9 QA). **P0** = blocks launch (false claims, wrong prices,
paywall, dead buttons), **P1** = big conversion lever, **P2** = polish.

Proposed positioning, used in the copy below (subtask 2 tests it):
- **One-liner (P30, 8 words):** "Know if a German flat is worth buying."
- **Primary public CTA (P25/P28):** "Check a flat for free" (opens the free evaluation tool).
- **Buy CTA (P28, BGB §312j):** "Buy now – EUR 89 for 12 months".

### 2.1 Marketing: `/` (`routes/index.tsx` → `Landing/LandingPage.tsx`) and `/pricing`

| Screen / section | Current message and CTA (quoted) | Principles | Change | Owner | Prio |
|---|---|---|---|---|---|
| Header (`LandingHeader.tsx`), on `/`, `/pricing`, `/tools/*`, public content | "Pricing" (ghost, `:29`, **hidden below `sm`** (`:27`) via `hidden sm:inline-flex`). Anonymous: "Log In" + **"Get Started"** (primary, `:45`). Logged in: "Go to Dashboard" (`:35`). | 16, 22, 28 | Show "Pricing" on mobile too. Replace "Get Started" with "Check a flat for free" (or move it out of the action colour, so the page's own CTA is the only primary). Keep "Log in" as a text link. | 4 | P1 |
| Hero (`HeroSection.tsx`) | Badge "Stop Renting. Start Building German Equity." (`:58`). H1 "Own German Property. Build Real Wealth." (`:62–64`). Sub "Plain-English guidance, calculators, and **contract explanations** … — start in 2 minutes." (`:69–70`). CTA **"Start My Journey"** → `/signup` (`:76`), microcopy "**Free** · No credit card · Takes 2 minutes" (`:79`). Second CTA "See How It Works" (`:88`). Five pills in five colours, including "Property Journey", "ROI Calculator", "Legal Guidance" (`:12–16`). | 7, 10, 11, 17, 18, 20, 24, 3, 2, 22, 28; UWG §5 | **Remove now (P0):** "contract explanations" (contract explainer is hidden), "Free · No credit card", and both "2 minutes" (unsourced). **Rewrite (P1):** H1 "Is this flat worth buying? Know before you make an offer." Sub: "Paste a listing. See the monthly cost, cash you need and red flags, in English." Show a real result screenshot or the demo above the fold (subtask 6). One CTA: "Check a flat for free" → `/tools/roi-calculator` with sample data. Remove the 5 pills and the gradient span. | 2 (P0 removals), 4, 6 | **P0** / P1 |
| Calculators section (`CalculatorsSection/*`) | Badge "Free · No sign-up required" (`:95`). Default tab is Mortgage, headline "Calculate your monthly mortgage payment before you sign anything." (`:49–51`). Evaluation tab "Evaluate a property **instantly**." (`:72`), sub "…clear picture in minutes" (`:75`). CTAs "Try the full … calculator" (`:55,66`), "Fill in a few details to get started" (`:76`), "See Detailed Result" (`MortgagePreview.tsx:158`, `PurchaseCostPreview.tsx:119`), **"See My Evaluation"** (primary, `PropertyEvaluationPreview.tsx:132`). | 6, 11, 22, 26, 28, 2 (`text-blue-600` `:61`) | Make **Property Evaluation the default and first tab** (P11). Remove "instantly" and "in minutes". Change CTAs to "See my cashflow" and "See all purchase costs". The badge stays: the tools really are free. | 4 | P1 |
| Features (`FeaturesSection.tsx`) | H2 "**Everything** You Need — From Search to Signing" (`:84`), "Purpose-built tools…" (`:87`). Five cards, each in its own colour (`:16–42`), including "Guided Property Journeys" and "Rent vs. Buy Calculator". | 6, 11, 26, 24, 2 | Cut to 3 outcome cards that support the one job: "Monthly cost and cashflow", "Every purchase cost by state", "Red flags before you sign". Remove "Everything" and the coloured icon tiles. | 2, 3, 4 | P1 |
| How it works (`HowItWorksSection.tsx`) | "How It Works", 5–6 journey phases with 6 colours. "…with **expert** checklists" (`:40`). | 6, 10, 26, 2 | Replace with 3 steps for the core loop: "1 Paste the listing · 2 See cost, cashflow, red flags · 3 Ask the agent for the right documents". Remove "expert". Journey phases move to the journey page. | 2, 4 | P1 (the "expert" removal is P0) |
| Free library (`FreeLibrarySection.tsx`) | "No sign-up required". H2 "{19} German real estate laws, in-depth guides, and a full glossary… — all free to read." Link "**Create a free account** to bookmark laws…" (`:85`). | 1, 25, 3 | Keep: this is the free SEO layer (decision a). **Remove the "Create a free account" sentence** (there is no free account). Counts come from `marketing.json` (OK). | 5 | **P0** |
| Comparison (`ComparisonTable.tsx`) | H2 "Why Expats Choose HeimPath" (`:129`). "A good broker is invaluable — but they work for the seller." DIY/broker "German only" (`:17–18`), "All 14 cost types" (`:25`), broker "€10k–€25k commission" (`:76`), "Works for seller" (`:70`), HeimPath "**Free during beta**" (`:77`). CTA "Start My Journey" (`:185`). Emerald/rose check icons. | 31, 3, 26, 2, 22; UWG §5/§6 | **P0:** change cost to "EUR 89 one-time, 12 months". Remove "German only", "Works for seller" and "€10k–€25k" unless a source is added to `marketing.json`. Source "14 cost types" from code (test-backed count) or remove it. Remove "invaluable". Rows: objective features only. Named-competitor version is subtask 8. CTA: none (one CTA per page lives in the hero and final section). | 2 (P0 claims), 8 | **P0** |
| Sample clause (`SampleClauseSection.tsx`) | "See It in Action". "A typical clause … translated and explained **the way HeimPath explains yours**." (`:103–104`). CTA "Evaluate a property free" (flag off, `:118`). Disclaimer present (`:87`). | 11, 22, 28; UWG §5 | With the contract explainer hidden, the line promises a feature we don't sell. **P0:** drop "the way HeimPath explains yours" or remove the section until the flag ships. Drop "free" from the CTA. **Keep the disclaimer** if the section stays. | 2, 4 | **P0** |
| Final CTA (`CtaSection.tsx`) | "/ Get Started" (`:24`). "Own More Than Just a Property." "**Join thousands of international buyers** who navigate German real estate with confidence…" (`:34`). CTA "**Create Free Account**" (`:48`), "See How It Works" (`:93`). Logged in: "Continue Your Journey" (`:40`). | 3, 26, 1, 28, 22; UWG §5 | **P0:** remove "Join thousands…" (no data) and "Create Free Account". New: "Your next offer is a EUR 300,000 decision. Check it first." CTA "Check a flat for free". Logged in: "Evaluate my next property" → `/evaluate`. | 2, 5 | **P0** |
| Testimonials (`TestimonialsSection.tsx`) | Not mounted (#310). | 29 | Mount only with real quotes from #320. | 8 | P2 |
| Footer (`LandingFooter.tsx`) | "Helping foreign investors and immigrants navigate the German real estate market **with confidence**." (`:86–87`). Columns: Product, Free Tools (`/tools/roi-calculator` labelled "ROI Calculator"), Company, Legal. | 4, 23, 26, 30 | Shareable line: "Know if a German flat is worth buying." Add share links (copy link, WhatsApp, LinkedIn). Rename "ROI Calculator" to "Property evaluation". **Keep the Legal column** (Terms, Privacy, Imprint). | 7 | P2 |
| `/pricing` (`PricingPage.tsx`) | Badge "Beta pricing — locked for early members" (`:185`). H1 "The cheapest owner is the expat who did the math" (`:188`). "HeimPath costs less per month than one hour with a German notary." (`:192`). **3 tiers:** Explorer "Free" with "save up to 3 properties", "Free tools at tools.heimpath.com" (`:28–46`). Buyer "€19 / month", "€149 / year · save 35%", "**Most Popular**", "Email support within 24 h" (`:52–70`). Investor "€39 / month", "Portfolio dashboard (coming soon)", "Priority support (response within 4 h)" (`:76–92`). All three CTAs say "**Get Started Free**" (`:33,59,83`). "Sign up free — no credit card required… Cancel anytime." (`:219`). FAQ: "**Most users** start researching from abroad" (`:241`), "prorated" (`:252`), "locked in forever" (`:267–272`). | 1, 8, 12, 27, 28, 32, 3, 26, 22; UWG §5; PAngV; BGB §312j | **P0, rebuild with #312:** one card "Buyer Pass · EUR 89 · one-time · 12 months · incl. VAT". List what it unlocks: unlimited saved evaluations, `/evaluate` with import, red flags, PDF, share link, exposé request email, journey and checklist. CTA "Buy now – EUR 89 for 12 months". Below the card: "Not ready? Try the free calculators" (text link to `/tools`). Remove beta, free tier, monthly/yearly, "Most Popular", "Cancel anytime", the notary comparison (notary fees follow GNotKG, they are not hourly), the SLA hours (unless guaranteed), "tools.heimpath.com" (that host is not in the app) and "Most users". FAQ: "Does it renew? No.", "What happens after 12 months?", "Refund and withdrawal" (BGB §356(5)). | 5 | **P0** |

### 2.2 Public tools: `/tools` (`routes/tools.tsx`) and children

| Route | Current message and CTA | Principles | Change | Owner | Prio |
|---|---|---|---|---|---|
| `/tools` layout + `ToolsCta.tsx` (anonymous only) | "Get the full HeimPath experience". "**Create a free account** to save your calculations, get shareable links, and access our guided property buying journey." CTAs "**Sign Up Free**" (`:26`) + "Log In" (`:29`). | 1, 8, 28, 22 | **P0:** "Save this result and get 12 months of full evaluations." CTA "Buy now – EUR 89 for 12 months" → pricing/checkout. "Log in" becomes a text link. | 5 | **P0** |
| `SaveSignUpCta` (`ToolsCta.tsx:36–49`) | "Create a free account to save results…" CTA "Sign Up Free" (`:46`). | 1, 28 | Same as above: "Save with a Buyer Pass". | 5 | **P0** |
| `/tools/` index | H1 "Free German Property Calculators". 4 cards: Property Cost, Mortgage, **ROI**, Rent vs. Buy. | 11, 14, 24, 28 | Put the evaluation tool first and call it "Is this flat a good deal?" (customer words, not "ROI"). Keep "free": this layer is free. Rent vs. Buy is not one of the 5 MVP calculators but stays public as SEO (open question). | 2 | P1 |
| `/tools/roi-calculator` (`PropertyEvaluationCalculator` + `SignupGate`) | H1 "German Rental Property ROI Calculator". Anonymous result is blurred: "Sign up free (or log in) to see your full evaluation…" CTAs "**Sign Up Free**" / "Log In" (`EvaluationSection.tsx:503–515`). Header CTAs "Import from listing" (primary, `ImportListingDialog.tsx:92`), "Reset", "Download as PDF". Disclaimer present. | 25, 8, 1, 22, 28, 10, 19 | This is the try-before-buy screen. Show the headline result for free (monthly cashflow, cash needed, yield, top red flag). Gate the multi-year model, PDF, save and share behind the pass with "Unlock the full report – EUR 89" (founder decides the split, §5). Retitle: "Is this flat a good deal?". **Keep `LegalDisclaimer variant="tax"`.** | 5, 6 | **P0** |
| `/tools/property-cost-calculator` (`HiddenCostsCalculator`) | H1 "German Property Purchase Cost Calculator". "…our calculator covers all 16 Bundesländer…". CTA "Calculate" (`:489`). PDF dialog: "Create a free account (or log in)…" / "Sign Up Free" (`:663–675`). | 1, 28, 24 | P0: PDF dialog becomes "PDF reports come with the Buyer Pass" with a buy CTA. P1: "Calculate" → "Show my total cost". Keep the disclaimer. | 5, 2 | **P0** |
| `/tools/mortgage-calculator` (`MortgageAmortisation`) | H1 "German Mortgage Calculator". CTAs "Calculate" (`MortgageAmortisationForm.tsx:405`), "Add Scenario", "Compare". Chart in amber/blue (`MortgageAmortisationChart.tsx:110–121`). | 28, 2, 22 | "Calculate" → "Show my monthly payment". Chart to greyscale plus teal. Keep the `financial` disclaimer. | 2, 3 | P1 |
| `/tools/rent-vs-buy-calculator` | H1 "Rent vs. Buy Calculator". CTA "Copy analysis" (`RentVsBuyCalculator.tsx:498`). | 28, 11 | "Copy analysis" → "Copy result as text". Keep the disclaimer. | 2 | P2 |

### 2.3 Public content: `routes/_public.tsx` layout (marketing shell when anonymous, app shell when logged in)

| Route | Current message and CTA | Principles | Change | Owner | Prio |
|---|---|---|---|---|---|
| `/articles` | H1 "Content Library", "In-depth guides to buying property in Germany". | 14, 5 | Customer wording: "Guides for buying in Germany". Per-section OG image. | 2, 7 | P2 |
| `/articles/$slug` (`ArticleDetail.tsx`) | Share buttons (`:199–241`). `LeadGenBanner` "Sign up for a **free account** to rate articles…" + "Sign Up Free" / "Log In" (`:340`, `LeadGenBanner.tsx:50–53`). Disclaimer (`:345`). | 1, 5, 28, 4 | **P0:** LeadGenBanner stops selling a free account. New text: "Check a flat you found – free" → `/tools/roi-calculator` (or the lead magnet, #315). Dynamic OG image with the article title (P5). **Keep the disclaimer.** | 5, 7 | **P0** (banner) / P2 (OG) |
| `/glossary`, `/glossary/$slug` | "Key German terms every property buyer should know". Detail LeadGenBanner "Sign up for a free account to save glossary terms…" (`GlossaryDetail.tsx:112`). | 1, 5 | As above. OG card: "Grunderwerbsteuer = property transfer tax". | 5, 7 | **P0** / P2 |
| `/laws`, `/laws/$lawId` | "German property laws explained in plain English". "My Bookmarks" (logged in). Detail LeadGenBanner (`LawDetail.tsx:279`), disclaimer (`:295`). | 1, 5 | As above. **Keep the `legal` disclaimer.** | 5, 7 | **P0** / P2 |

### 2.4 Auth: `AuthLayout.tsx` around login, signup, recover, reset, verify

| Route | Current message and CTA | Principles | Change | Owner | Prio |
|---|---|---|---|---|---|
| AuthLayout side panel | "Navigate German Real Estate **with Confidence**" (`:84`). Feature list includes "**Document Translation** — AI-powered translation of German legal documents" (`:34–35`) and "**Portfolio Management**" (`:39`). Both are hidden by flags. | 11, 24, 26; UWG §5 | **P0:** remove the hidden features. Show 3 things a pass buys, plus a real result screenshot. Heading: "Know if a German flat is worth buying." | 2 | **P0** |
| `/signup` | H1 "Create your account", "Start your German property journey today". Meta "Create a **free** HeimPath account…" (`:83`). CTA "Create Account" (`:280`). Success: "Go to sign in" (custom `bg-blue-600`, `:112`). Terms and Privacy consent line (`:284–296`). | 1, 8, 28, 2 | With #312, signup runs straight into checkout: "Create account and continue to payment". Remove "free" from the meta. "Go to sign in" uses the primary token. **Keep the Terms/Privacy line.** Founder decision needed on whether to drop the "Residency Status" field (fewer fields before paying). | 5, 3 | **P0** |
| `/login` | "Welcome back", "Sign in to continue your property journey". CTA "Sign In" (`:232`). Unverified: "Resend verification email". | 28, 14 | "Log in" is fine. Subline: "Log in to see your saved properties." | 2 | P2 |
| `/recover-password`, `/reset-password` | "Forgot your password?", "Set new password". | 28 | Fine. CTAs already say what happens. | — | — |
| `/verify-email` | "Email verified!" / "Verification failed". Button colour `text-blue-600` loader. | 2, 28 | Success CTA: "Get your Buyer Pass" for unpaid users, "Go to my properties" for paid users. | 5, 3 | P1 |
| `/unsubscribe` | "Unsubscribed" / "Unsubscribe failed". Lists "Document Translated" and "Subscription Expiring" types (`:25,30`). | — | **Keep (GDPR/UWG §7).** Rename "Subscription Expiring" to "Pass expiring" with #312. | 5 | P2 |

### 2.5 Legal pages

| Route | State | Change | Owner | Prio |
|---|---|---|---|---|
| `/imprint` | DDG §5 Impressum. | **Must stay.** No principle changes. | — | — |
| `/privacy` | §5 says no third-party analytics cookies (`:277–287`). Mentions "subscription status" (`:128,234`). | Update with #312 (one-time payments) and #313 (cookieless analytics). | 5 | P1 |
| `/terms` | "§5 Subscriptions and Payments": "free and paid subscription tiers… billed… monthly or annual… cancel" (`:126–141`). | **P0 with #312:** rewrite §5 for the one-time EUR 89 pass, 12-month term, no auto-renewal, withdrawal waiver for digital content (BGB §356(5)). Grandfather clause for existing subscribers. | 5 | **P0** |

### 2.6 Shared and error pages

| Route | Current message and CTA | Principles | Change | Owner | Prio |
|---|---|---|---|---|---|
| `/shared/evaluation/$shareId` | H1 = evaluation name or "Property Evaluation", "Shared property evaluation — read-only view". Inputs, results, cashflow table. **No red flags, no `head()`, so the default OG image.** Footer "Create your own evaluation on HeimPath" + "**Get Started**" (`:167`). Not found: "Go to Home" (`:198`). Disclaimer present. | 5, 19, 10, 28, 4 | **P1:** make this the viral surface. Above the fold, a one-glance verdict card: price, monthly cashflow, yield, red-flag count. Dynamic OG image of the same card (P5/P19), **without the address** (GDPR). CTA: "Check your own flat for free". Show red flags. **Keep the disclaimer.** | 7 | P1 |
| 404 (`NotFound.tsx`), error (`ErrorComponent.tsx`) | "Oops!", "Go Back" / "Go Home". | 28, 14 | "Go to the homepage" / "Back to my properties". | 2 | P2 |

### 2.7 Logged-in app (MVP): `routes/_layout.tsx` → `AppShell.tsx`

| Route | Current message and CTA | Principles | Change | Owner | Prio |
|---|---|---|---|---|---|
| AppShell | Sidebar: Dashboard, Evaluate Property, Journeys, Calculators, Viewing Checklist, Laws, Glossary, Articles, Mortgage Guide, Bank Account Guide (+ flagged items). Header: search, activity (6 colours, `AppShell.tsx:ACTIVITY_COLORS_NAV`), notifications. Amber unverified-email banner. Footer with Imprint. | 11, 2, 1, 8 | **P0 (with #312):** unpaid users (no pass) see a paywall screen in place of `/evaluate`, and save is blocked. Add a "Get Buyer Pass" sidebar item for unpaid users only. P1: activity icons go grey. **Keep the footer Imprint link.** | 5, 3 | **P0** |
| `/dashboard` (`DashboardPage.tsx`, `OnboardingWizard.tsx`, `GettingStartedChecklist.tsx`) | "Welcome back, {name}", "Evaluate properties you find and track your buying journey." (`:86–91`). Cards: My Properties ("Add property" `:202` / "Evaluate your first property" `:223`), Journey ("Continue" `:143`) or empty "Start Your Property Journey" + "Start Journey" (`:168`), budget, days-to-target, saved items, Getting Started checklist (5 items; "Upload a document" is correctly flag-gated, `GettingStartedChecklist.tsx:75`), Quick Actions (4–5 links with coloured icons). Wizard offers 4 paths ("Calculate Hidden Costs", "Check Financing Eligibility", "Start My Journey", "Evaluate a Property", `OnboardingWizard.tsx:122–141`), "What's your **most** urgent next step?" (`:149`), "…which banks are **most likely** to approve…" (`:131`). Cashflow badge emerald/red. | 6, 11, 22, 28, 26, 2 | **P1:** one idea: "Your properties". One primary CTA: "Evaluate a new property". Journey becomes a secondary card (outline button "Open my buying plan"). Remove Quick Actions (they repeat the sidebar). Cut the wizard to one question, or remove it and go straight to `/evaluate`. Cut the checklist to the evaluation loop. Remove the "most likely to approve" claim (P0, done in the truth pass). Cashflow badge: +/− sign plus text, muted red only when negative. | 4, 2, 3 | P1 |
| `/evaluate` (`PropertyEvaluationCalculator.tsx`) | H1 "Property Evaluation Calculator", "Analyze investment property cashflow and returns". Header: "**Import from listing**" (primary), "Reset", "Download as PDF" (`:670–679`). Inputs with coloured section headers (`SECTION_COLORS`, `propertyEvaluation.ts:53–62`: yellow/green/orange/purple/red). Results: grade badges green/amber/red, `RedFlagsCard` red/amber/emerald. Save card "**Save Evaluation**" (primary, `:748`), "{n} of {limit} **free** saved properties left" (`:755`), "the free limit… Upgrade to save more" (`:763–766`), share link "Copy". Exposé card "Copy" (primary) + "Open in mail app". Disclaimer present. | 6, 22, 28, 2, 8, 1, 19, 10 | **P0 (with #312):** remove the free-limit copy. Unpaid users never reach the form (paywall). **P1:** two-step screen. Step 1 has one idea and one CTA: "Paste a listing" → "Fill in from listing". Step 2 is the result: verdict card on top (P19), then the one primary CTA "Save this property". PDF, share and exposé become secondary (outline). Section headers lose their colours. Red flags use icon + text, with muted red only for high risk. Rename H1 to "Is this flat a good deal?". **Keep `LegalDisclaimer variant="tax"`.** | 5, 4, 3 | **P0** / P1 |
| `/calculators` (5 MVP calculators) | H1 "Financial Calculators", "Plan your property investment with our financial tools". Cards: Hidden Costs, Property Evaluation, Mortgage Eligibility Checker, Mortgage Amortisation, Rent Analyser (others behind `advancedCalculators`, PR #426). Back button "All Calculators". | 11, 14, 28, 2 | Customer wording: "Hidden Costs" → "What will I pay on top?", "Mortgage Eligibility Checker" → "Will a bank lend to me?". Property Evaluation links to `/evaluate` (avoids two homes for one tool). Charts to greyscale plus teal. Calculator CTAs per §3.4. **Keep the per-calculator disclaimers.** | 2, 3, 4 | P1 |
| `/journeys` | "My Journeys", "Track your property buying progress". CTA "New Journey" (`journeys/index.tsx:62`). | 28, 14 | "Start a buying plan". | 2 | P2 |
| `/journeys/new` | "Start Your Property Journey", "…your personalised path from renter to property owner". `JourneyWizard`. | 6, 28 | One question per wizard screen (it already is), final CTA "Create my plan". | 4 | P2 |
| `/journeys/$journeyId` (layout + index) | Journey detail, phase colours (6–10 hex colours in `JourneyRingChart.tsx:30–45`), step cards "Not Started" / "In Progress", "Continue" (`NextStepWidget.tsx:114`), phase completion copy (`PhaseCompletionCta.tsx:166–180`). | 6, 22, 2, 28 | Phases in greyscale plus teal for the current step. "Continue" → "Open next step: {title}". | 3, 4 | P1 |
| `/journeys/$journeyId/property-evaluation` | Same calculator as `/evaluate` with a back arrow. Disclaimer present. | same as `/evaluate` | Inherits the `/evaluate` changes. | 4 | P1 |
| `/viewing-checklist` | "Property Viewing Checklist", "Track and assess every property you visit." CTA "New Viewing" (`ViewingList.tsx:122`). | 28 | "Add a viewing". | 2 | P2 |
| `/laws/bookmarks` | "My Bookmarks". | — | No change. | — | — |
| `/settings` (Subscription tab: `Profile/SubscriptionCard.tsx`, `SubscriptionUpgrade.tsx`) | **Shows a third, different price list:** "Free €0", "Premium **€19**", "Enterprise **€99**" with "2 **expert** consultations/mo", "Team collaboration (up to 10)", "API access", "Dedicated account manager" (`SubscriptionUpgrade.tsx:45–87`), plus "Document translation credits", "Expert consultations" (`SubscriptionCard.tsx:59–61`). "**Most Popular**" (`:122`). **"Upgrade to …" does nothing:** `onUpgrade` is not passed (`settings.tsx:67`), so the handler returns early (`SubscriptionUpgrade.tsx:192–195`). | 1, 12, 27, 28, 26; UWG §5 | **P0:** replace with a "Buyer Pass" card: status, expiry date, "Buy now – EUR 89 for 12 months" (or "Extend by 12 months"). Grandfathered subscribers see "Manage subscription" (billing portal). Delete the plan grid and all features that don't exist. Rename the tab "Pass & billing". | 5 | **P0** |
| `/notifications` | "Notifications", settings icon. | — | No change. | — | — |
| `/search` | "Search Results", "No results found". | — | No change. | — | — |
| `/mortgage-guide` (flag on by default) | Lives under `_layout` (auth guard). Prerendered for SEO, but anonymous browsers are redirected to `/login` client-side (`_layout.tsx` beforeLoad). Weak words: "Best access" (`:51`), "**Most** favourable rates" (`:58`), "**Most** major banks" (`:74`), "**Very** few specialist banks" (`:114`). | 25, 26 | Move to `_public` so it is a real free SEO page (P25). Swap weak words for counts or named banks with a date and source. Add the `financial` disclaimer page-wide (today only `AffordabilityCalculator` has it). | 2 | P1 |
| `/bank-account-guide` (flag on by default) | Same auth-guard issue. "**Best** for EU residents" (`:66`), "**Most** German banks only accept residents…" (`:388–389`). Compares named banks (N26, DKB, Deutsche Bank, Commerzbank). | 25, 26; UWG §6 does not apply (HeimPath isn't a bank), but facts need a date | Move to `_public`. Add a "last checked" date per bank. Remove "Best"/"Most". | 2 | P1 |
| `/admin` | Internal ("Admin", "Manage users and content"). | — | Out of scope. | — | — |

### 2.8 Hidden by MVP flags (out of scope for redesign; listed only)

| Flag (`features.ts`) | Routes / UI | Leftover references outside the flag (fix in the P0 truth pass) |
|---|---|---|
| `contractExplainer` | `/contract-explainer`, landing sample-clause CTA | Hero "contract explanations" (`HeroSection.tsx:69`), sample clause "explains yours" (`SampleClauseSection.tsx:104`), "Upgrade to Premium" copy in `ContractExplainerPage.tsx:149–157,385,547` (fix when the flag ships) |
| `documents` | `/documents`, `/documents/$documentId` | AuthLayout "Document Translation" (`AuthLayout.tsx:34`), JSON-LD "Document translation" (`index.html:71`), weekly digest "Docs Translated" (email), unsubscribe "Document Translated" (`unsubscribe.tsx:25`) |
| `portfolio` | `/portfolio`, `/portfolio/$propertyId`, journey "Add to Portfolio" | AuthLayout "Portfolio Management" (`AuthLayout.tsx:39`), pricing "Portfolio dashboard (coming soon)" (`PricingPage.tsx:89`) |
| `professionals` | `/professionals`, `/professionals/$professionalId` | none found |
| `rentalJourney` | rental journey type in the wizard | none found |
| `advancedCalculators` | 9 calculators in `/calculators` | Hero pill "ROI Calculator" (fine: it maps to evaluation), ComparisonTable "AfA depreciation calculator" row (`ComparisonTable.tsx:56`). AfA appears in the evaluation output, so the row stays true but should say "AfA in every evaluation". |

### 2.9 Emails (backend)

| Email | Source | Current subject, message and CTA | Principles | Change | Owner | Prio |
|---|---|---|---|---|---|---|
| Verify email | `backend/app/utils.py:267–320` (inline HTML) | "{project} - Verify your email address". "Welcome to {project}!" Button "Verify Email" in `#3498db`. | 28, 2, 21, 4 | Subject "Confirm your email to start checking flats". Button "Confirm my email" in teal `#009688`. One-line footer with the shareable one-liner, Imprint link and address. | 7, 3 | P2 |
| Password reset (current) | `utils.py:323–378` (inline) | "{project} - Reset your password". Red `#e74c3c` button "Reset Password", red expiry text. | 2, 28 | Button "Choose a new password" in teal. Expiry in black text. Imprint footer. | 3 | P2 |
| Password reset (legacy) | `email-templates/src/reset_password.mjml` → `build/reset_password.html`; subject "Password recovery for user {email}" (`utils.py:167–181`) | Legacy, teal `#009688`. | — | Check whether it is still sent. If not, delete it (dead code). | 9 | P2 |
| New account (admin-created) | `src/new_account.mjml`; `utils.py:184–198` | "New account for user {username}", shows the **password in clear text**, "Go to Dashboard". | 28 | Out of the principles' scope. Flag to security: don't email passwords. Send a set-password link. | — | P1 (security) |
| Notification | `build/notification.html`, `notification_service.py:283–325` | Subject "{project}: {title}". Navy header `#1e3a5f`. CTA "View details" (`:309`). "Unsubscribe from these emails". | 2, 28 | CTA names the action ("Open step: …", "See my evaluation"). Header black on white. **Keep the unsubscribe link.** Add Imprint link and address. | 3, 2 | P2 |
| Weekly digest | `build/weekly_digest.html`, `digest_service.py:180–194` | "{project} — Your Weekly Progress". Stats include "**Docs Translated**" (hidden feature) and "Calcs Saved". CTA "Go to Dashboard". | 3, 28, 6; UWG §5 | **P0:** remove "Docs Translated" while documents are hidden. P2: one idea, "Your properties this week", CTA "Evaluate your next flat". **Keep the unsubscribe link.** | 2 | **P0** (stat) / P2 |
| Pass expiring (new, #312) | — | Planned in #312 ("pass expiring in 14 days"). | 27, 28 | CTA "Extend 12 months – EUR 89". No auto-renewal. | 5 | P1 |
| Lead magnet / drip | #315 / #316 (not built) | — | 21, 24, 25 | Must follow this audit's copy deck and claims rules. | 2 | P2 |

### 2.10 OG and share images

| Surface | Current | Principles | Change | Owner | Prio |
|---|---|---|---|---|---|
| Default (`common/seo.ts:14`, `index.html:15`) | One static `/images/og-heimpath.jpg` (1200×630) on every page. Alt "HeimPath — Buy Property in Germany as a Foreigner \| English Guide & Calculators". | 5, 30 | Redesign as a thumbnail: one-liner in large black text on white, teal mark, no photo. | 7 | P2 |
| Pages with `seoMeta` and no `ogImage` (index, pricing, login, signup, terms, privacy, imprint, laws/articles/glossary list and detail, `/tools/*` via `toolsMeta.ts`, bank-account-guide) | All inherit the default. | 5 | Per-page images: tools (calculator name + sample result), laws/glossary/articles (title card), generated at prerender time. | 7 | P2 |
| `/shared/evaluation/$shareId` | No `head()`, so `index.html` defaults. | 5, 19 | Dynamic verdict-card image (price, cashflow, yield, red-flag count; **no address**), via an image endpoint because share IDs are runtime data. | 7 | P1 |
| JSON-LD (`index.html:33–75`) | Organization description lists "document translation". WebApplication offer `"price": "0"`, "Free tier with basic features", featureList includes "Guided property buying journey" and "Document translation". | UWG §5 | **P0:** offer EUR 89 one-time, remove "Document translation" and "Free tier". | 2, 5 | **P0** |
| In-app logged-in pages | `meta: [{ title }]` only. Not shared publicly. | — | No OG needed (they redirect to login). | — | — |

## 3. Cross-cutting findings

### 3.1 Colour audit

**Tokens in `frontend/src/index.css` (`:root`, light):**

| Token | Value | Hue | Verdict |
|---|---|---|---|
| `--background`, `--card`, `--popover` | `oklch(1 0 0)` | white | keep |
| `--foreground` and `*-foreground` | `oklch(0.145 0 0)` / `0.205` | near-black | keep |
| `--primary`, `--sidebar-primary` | `oklch(0.5982 0.10687 182.4689)` | **teal** (action colour) | keep, restrict to primary/buy CTA |
| `--secondary`, `--muted`, `--accent`, `--sidebar-accent` | `oklch(0.97 0 0)` | grey | keep (neutral) |
| `--muted-foreground` | `oklch(0.556 0 0)` | grey | keep |
| `--border`, `--input`, `--ring` | `oklch(0.922 / 0.708 0 0)` | grey | keep |
| `--destructive` | `oklch(0.577 0.245 27.325)` | **red** | becomes the one exception: mute it (lower chroma, ~0.15) |
| `--chart-1…5` | orange, teal, dark blue, yellow, amber | 5 hues | replace with 3 greys + teal + muted red |
| `.dark` | same pattern; charts purple/green/amber/violet/red | — | same treatment |

**Where colour is used outside the tokens** (raw Tailwind palette classes in `frontend/src`,
counted by `grep`): blue 503 uses in 83 files, amber 363/60, green 317/62, red 181/40,
purple 93/24, orange 82/18, yellow 73/14, emerald 69/17, teal 54/10, gray 32/11, rose 30/7,
indigo 25/5, cyan 16/2, lime 8/2, sky 6/1, pink 4/1. Hex palettes:
`common/styles/Colors.ts` (blue/green/red/yellow/amber/orange/purple/teal/indigo/cyan/rose),
`Dashboard/JourneyRingChart.tsx:30–45`, PDFs (`Calculators/common/PdfHelpers.ts:14`
`BRAND_BLUE #155DFC`, `GenerateEvaluationPdf.ts:38–39` green/red), emails (`#3498db`,
`#e74c3c`, `#1e3a5f`, `#009688`).

| Semantic use | Where | Proposal (decision c) |
|---|---|---|
| **Brand conflict: logo is blue, action colour is teal** | `Common/Logo.tsx:21,36` (`bg-blue-600`, `text-blue-600`). Also pricing highlight `PricingPage.tsx:114,120`, hero gradient `HeroSection.tsx:63`, auth links `hover:text-blue-600`, signup button `signup.tsx:110`, PDF `BRAND_BLUE` | Logo goes black (wordmark) with a teal mark. Remove every blue. **P1** |
| Risk / red flags | `RedFlagsCard.tsx:29,35,87,101` (red/amber/emerald), grade badges `EvaluationSection.tsx:40–45,305` | Icon + text label ("High risk", "Check", "OK"). **Muted red only for high risk.** Amber and green go. |
| Positive / negative cashflow | `DashboardPage.tsx` badge (emerald/red), evaluation results | Sign + text ("−€120/mo"). Muted red only for negative numbers. |
| Section colour coding | `propertyEvaluation.ts:53–62` `SECTION_COLORS` (yellow/green/orange/purple/red headers) | Grey headers. |
| Decorative icon tiles | Features, FreeLibrary, HowItWorks, hero pills, AppShell activity, Dashboard quick actions, journey phases | Black or grey icons. Teal only on the current or primary item. |
| Comparison ticks | `ComparisonTable.tsx:96,103` (emerald/rose) | Black check and grey dash. |
| Legal disclaimer | `LegalDisclaimer.tsx` (amber box) | Grey border + info icon + black text. **Content unchanged, still non-dismissible.** |
| Warnings and banners | Unverified-email banner (`AppShell.tsx`, amber), login spam hint (`login.tsx:140`, amber), sample clause risk panel (amber) | Grey box + icon. |
| Errors and destructive actions | `--destructive`, delete dialogs, form errors | **The documented exception:** muted red. |
| Charts | `Colors.Chart` (`MortgageAmortisationChart.tsx:110–121`), recharts in 11 calculator/portfolio files, `JourneyRingChart` | Greyscale series + teal for the series the user cares about. Muted red only for losses. |
| Emails | see §2.9 | Black text, white background, teal button. |

**Exception (decision c), to document in subtask 3:** one muted red (proposed
`oklch(0.55 0.15 27)`, contrast ≥ 4.5:1 on white) is allowed only for (1) destructive
actions, (2) high-risk red flags, (3) negative money values, (4) form errors. Nothing else
may use a hue other than teal.

### 3.2 Weak words (P26)

Product copy only. Domain terms such as the grade "Very Poor" and error text such as "Too
many imports" are excluded.

| File:line | Text | Fix |
|---|---|---|
| `Landing/FeaturesSection.tsx:84` | "**Everything** You Need — From Search to Signing" | Name the 3 outcomes |
| `Landing/FeaturesSection.tsx:87` | "**Purpose-built** tools…" | Delete |
| `Landing/CalculatorsSection/CalculatorsSection.tsx:72` | "Evaluate a property **instantly**" | "See the monthly cost of any listing" |
| `Landing/CtaSection.tsx:34` | "Join **thousands**… with **confidence**" | Delete (also unverifiable) |
| `Landing/LandingFooter.tsx:87` | "…with **confidence**." | One-liner |
| `Common/AuthLayout.tsx:84` | "…with **Confidence**" | One-liner |
| `Landing/ComparisonTable.tsx:132` | "A good broker is **invaluable**" | Delete |
| `Landing/HowItWorksSection.tsx:40` | "**expert** checklists" | "checklists" |
| `Landing/PricingPage.tsx:58,64,87` | "**Everything** you need…", "Everything in…" | List the items |
| `Landing/PricingPage.tsx:62` | "**Most** Popular" | Delete (single pass) |
| `Landing/PricingPage.tsx:82` | "**serious** portfolio builders" | Delete |
| `Landing/PricingPage.tsx:188` | "The **cheapest** owner…" | Rewrite |
| `Landing/PricingPage.tsx:194` | "buy with **confidence**" | Delete |
| `Landing/PricingPage.tsx:241` | "**Most** users start researching from abroad" | Delete or source |
| `Landing/PricingPage.tsx:267` | "**really** locked in forever?" | Delete (FAQ removed) |
| `Onboarding/OnboardingWizard.tsx:131` | "banks are **most** likely to approve" | Delete (also a claim) |
| `Onboarding/OnboardingWizard.tsx:149` | "your **most** urgent next step?" | "What do you want to do first?" |
| `Onboarding/GettingStartedChecklist.tsx:166` | "get the **most** out of HeimPath" | "3 steps to your first evaluation" |
| `Profile/SubscriptionUpgrade.tsx:64,83,122,210` | "**Everything** you need", "**Most** Popular", "**best** fits" | Deleted with the component (§2.7) |
| `Profile/SubscriptionCard.tsx:61,71` | "**Expert** consultations", "**Everything** in Premium" | Deleted with the component |
| `routes/_layout/mortgage-guide.tsx:51,58,74,114,117` | "**Best** access", "**Most** favourable", "**Most** major banks", "**Very** few", "**Very** limited" | Counts or named banks |
| `routes/_layout/bank-account-guide.tsx:66,388–389` | "**Best** for EU residents", "**Most** German banks", "the **most** accessible" | Facts with a date |
| `Calculators/PropertyEvaluationCalculator/sections/FinancingSection.tsx:94` | "**Many** German [banks]…" | Number or remove |
| `Calculators/PropertyEvaluationCalculator/PropertyEvaluationCalculator.tsx:764` | "evaluate as **many** as you like" | Removed with the free-limit copy |

Subtask 2 turns this list into a banned-word lint for copy constants. Subtask 9 checks the
rendered pages.

### 3.3 Unverifiable or false claims (UWG §5/§6)

`marketing.json` today sources only `lawCount` (19), `glossaryTermMinimum` (50),
`articleMinimum` (12) and journey phases/steps. These are test-backed
(`backend/tests/core/test_marketing_claims.py`) and fine. Everything below has no source.

| File:line | Claim | Status | Action |
|---|---|---|---|
| `Landing/CtaSection.tsx:34` | "Join thousands of international buyers" | No user data | **Remove (P0)** |
| `Landing/HeroSection.tsx:70,79` | "start in 2 minutes", "Takes 2 minutes" | Not measured | Remove, or measure with #313 and add to `marketing.json` |
| `Landing/HeroSection.tsx:69` | "contract explanations" | Feature hidden | **Remove (P0)** |
| `Landing/HeroSection.tsx:79`, `CtaSection.tsx:48`, `FreeLibrarySection.tsx:85`, `ToolsCta.tsx:21,26,43,46`, `LeadGenBanner.tsx:22,50`, `ArticleDetail.tsx:340`, `GlossaryDetail.tsx:112`, `LawDetail.tsx:279`, `EvaluationSection.tsx:503,509`, `HiddenCostsCalculator.tsx:663,675`, `signup.tsx:83`, `PricingPage.tsx:28–33,219,242` | "Free account", "Sign Up Free", "No credit card" | False once #312 ships (decision a) | **Rewrite with #312 (P0)** |
| `Landing/SampleClauseSection.tsx:104` | "explained the way HeimPath explains yours" | Feature hidden | **Remove (P0)** |
| `Landing/ComparisonTable.tsx:17–18` | DIY/broker "German only" | Over-generalised, §6 | Remove |
| `Landing/ComparisonTable.tsx:25` | "All 14 cost types" | Not in `marketing.json` | Source from code (add `costTypeCount` + test) or remove |
| `Landing/ComparisonTable.tsx:35` | "All 16 German states" | True (16 Länder). Add to `marketing.json` with a test against the tax table | Keep, source |
| `Landing/ComparisonTable.tsx:70` | broker "Works for seller" | Not always true (BGB §656c split commission, buyer-side agents) | Remove or reword factually |
| `Landing/ComparisonTable.tsx:76` | broker "€10k–€25k commission" | No source | Remove, or compute from a cited commission rate × a cited price range |
| `Landing/ComparisonTable.tsx:77` | "Free during beta" | Contradicts the pricing page | **Replace with "EUR 89 one-time" (P0)** |
| `Landing/PricingPage.tsx:46` | "Free tools at tools.heimpath.com" | The host doesn't exist in the app (tools are at `/tools`) | **Remove (P0)** |
| `Landing/PricingPage.tsx:70,92` | "Email support within 24 h", "response within 4 h" | SLA not guaranteed | **Remove (P0)** |
| `Landing/PricingPage.tsx:89` | "Portfolio dashboard (coming soon)" | Hidden feature | **Remove (P0)** |
| `Landing/PricingPage.tsx:99,185,267–272` | "Beta pricing — locked for life" | Being withdrawn by the pricing change | **Remove (P0)** |
| `Landing/PricingPage.tsx:192` | "costs less per month than one hour with a German notary" | Notary fees are set by GNotKG, not by the hour | **Remove (P0)** |
| `Landing/PricingPage.tsx:241` | "Most users start researching from abroad" | No data | **Remove (P0)** |
| `Landing/PricingPage.tsx:260–262` | "retained for 30 days after cancellation" | Matches `dataRetention.json` (30 days, documents) only for documents | Reword per #309/#321 retention |
| `Common/AuthLayout.tsx:34–35,39` | "Document Translation — AI-powered", "Portfolio Management" | Features hidden | **Remove (P0)** |
| `Onboarding/OnboardingWizard.tsx:131` | "show which banks are most likely to approve your application" | Not what the checker does (it shows lender access and a score) | **Rewrite (P0)** |
| `Landing/HowItWorksSection.tsx:40` | "expert checklists" | No named expert | Remove "expert" |
| `Profile/SubscriptionUpgrade.tsx:45–87`, `SubscriptionCard.tsx:39–75` | €19 Premium, €99 Enterprise, "expert consultations", "API access", "Team collaboration", "Dedicated account manager", "Document translation credits" | Products and features that don't exist | **Delete (P0)** |
| `index.html:58–72` | JSON-LD offer price 0 "Free tier", "Document translation" | False after #312 / hidden | **Fix (P0)** |
| Weekly digest email | "Docs Translated" stat | Hidden feature | **Remove (P0)** |

**Required `marketing.json` additions (subtask 2, step 1):** a `source` field per metric
(decision d), plus `stateCount: 16`, `costTypeCount` (if kept), `buyerPass: {priceEur: 89,
months: 12}` read by pricing, comparison, JSON-LD and settings, so the price lives in one
place. Optionally `timeToFirstResultSeconds` once #313 measures it.

### 3.4 CTAs that don't say what happens next (P28)

| File:line | Current | Proposed |
|---|---|---|
| `LandingHeader.tsx:45` | "Get Started" | "Check a flat for free" |
| `HeroSection.tsx:76`, `ComparisonTable.tsx:185` | "Start My Journey" | "Check a flat for free" |
| `HeroSection.tsx:88`, `CtaSection.tsx:93` | "See How It Works" | Remove (one CTA), or "See a sample result" |
| `CtaSection.tsx:24` | "/ Get Started" (label) | Remove |
| `CtaSection.tsx:48` | "Create Free Account" | "Check a flat for free" |
| `CtaSection.tsx:40` | "Continue Your Journey" | "Evaluate my next property" |
| `PricingPage.tsx:33,59,83` | "Get Started Free" (×3) | "Buy now – EUR 89 for 12 months" (×1) |
| `ToolsCta.tsx:26,46`, `LeadGenBanner.tsx:50`, `EvaluationSection.tsx:509`, `HiddenCostsCalculator.tsx:675` | "Sign Up Free" | "Unlock the full report – EUR 89" or "Save with a Buyer Pass" |
| `MortgagePreview.tsx:158`, `PurchaseCostPreview.tsx:119` | "See Detailed Result" | "See my monthly payment" / "See all purchase costs" |
| `CalculatorsSection.tsx:76` | "Fill in a few details to get started" | "Check a flat for free" |
| `SampleClauseSection.tsx:118` | "Evaluate a property free" | "Check a flat for free" (or remove) |
| `shared/evaluation.$shareId.tsx:167` | "Get Started" | "Check your own flat for free" |
| `shared/evaluation.$shareId.tsx:198`, `ErrorComponent.tsx:23` | "Go to Home" / "Go Home" | "Go to the homepage" |
| `NotFound.tsx:24` | "Go Back" | "Back to the previous page" |
| `signup.tsx:280` | "Create Account" | "Create account and continue to payment" (after #312) |
| `DashboardPage.tsx:143`, `NextStepWidget.tsx:114` | "Continue" | "Open next step" |
| `DashboardPage.tsx:168` | "Start Journey" | "Create my buying plan" |
| `DashboardPage.tsx:282` | "View" (portfolio, hidden) | — |
| `journeys/index.tsx:62` | "New Journey" | "Start a buying plan" |
| `ViewingList.tsx:122` | "New Viewing" | "Add a viewing" |
| `HiddenCostsCalculator.tsx:489`, `MortgageAmortisationForm.tsx:405` | "Calculate" | "Show my total cost" / "Show my monthly payment" |
| `MortgageCompareRates.tsx:287` | "Compare" | "Compare rates" |
| `SubscriptionUpgrade.tsx:177` | "Upgrade to {plan}" (dead button) | "Buy now – EUR 89 for 12 months" |
| `OnboardingWizard.tsx:395` | "Next" | Fine inside a wizard. Last step: name the destination |
| `notification_service.py:309` | "View details" | Name the target ("Open step", "See evaluation") |
| Email buttons "Verify Email", "Go to Dashboard" | — | "Confirm my email", "See my properties" |

### 3.5 Screens with more than one primary CTA (P22)

"Primary" means the default `Button` variant (teal) or a custom filled button.

| Screen | Primary CTAs today | Keep |
|---|---|---|
| `/` landing | Header "Get Started", hero "Start My Journey", "See My Evaluation" (evaluation tab), comparison "Start My Journey", sample-clause button, final "Create Free Account" (6) | Header + hero + final all say "Check a flat for free". Everything else becomes outline or a text link |
| `/pricing` | Header "Get Started", highlighted tier "Get Started Free" (+2 outline) | "Buy now – EUR 89 for 12 months" only |
| `/tools/*` | Header "Get Started", in-result "Sign Up Free" / gate "Sign Up Free", `ToolsCta` "Sign Up Free", calculator "Calculate" | The calculator's own action, then one unlock CTA in the result. Remove `ToolsCta` duplicates |
| `/tools/roi-calculator`, `/evaluate` | "Import from listing", "Save Evaluation", exposé "Copy" (+ gate "Sign Up Free" when anonymous) | Before the result: "Fill in from listing". After: "Save this property" |
| Article / law / glossary detail (anonymous) | Header "Get Started", LeadGenBanner "Sign Up Free" | One: "Check a flat for free" |
| `/dashboard` | "Add property" / "Evaluate your first property", journey "Continue" or "Start Journey", onboarding wizard action, (Getting Started links) | "Evaluate a new property" |
| `/settings` → Subscription | 2× "Upgrade to …" | One pass CTA |
| `/journeys/$id` | Step "Continue", phase-completion CTA, task checkboxes | One: next step |
| `/signup` success | "Go to sign in" (custom blue) | Fine (single), recolour |

## 4. Implementation plan (subtasks 2–9, in order)

Each step is one PR unless marked. "AC" = acceptance criteria. Follow
`.claude/skills/ship/SKILL.md`.

| # | PR | Subtask | Scope | AC |
|---|---|---|---|---|
| 1 | **P0 truth pass** (can ship before #312) | 2 | Remove every §3.3 claim not tied to pricing: thousands, 2 minutes, contract explanations, "explains yours", AuthLayout hidden features, comparison "German only" / "Works for seller" / "€10k–€25k" / "invaluable", "expert", onboarding bank claim, JSON-LD "Document translation", digest "Docs Translated", pricing SLA hours / tools.heimpath.com / "coming soon" / notary line / "Most users". Add a `source` field to `marketing.json` and `stateCount` (+ `costTypeCount` or drop the row) with backend tests. | `grep` for each removed string returns nothing. `test_marketing_claims.py` covers the new keys. No visible mention of a flagged-off feature with flags at their defaults. Disclaimers unchanged (snapshot). |
| 2 | **Buyer Pass backend + checkout** | 5 → **covered by #312** | One-time Stripe Checkout (`mode=payment`) for EUR 89 / 12 months, `buyer_pass_expires_at`, stackable renewals, refund revoke, grandfathered subscribers, expiry email. `FREE_SAVED_EVALUATION_LIMIT=0`. Withdrawal waiver consent and §312j button text at checkout. | As defined in #312. Checkout button text says the user pays. The waiver checkbox is stored with the order. |
| 3 | **Paywall + pricing copy** (after #312 merges) | 5 | Unpaid users: `/evaluate` and save → paywall screen ("Know if a flat is worth buying. EUR 89 for 12 months." + "Buy now – EUR 89 for 12 months" + "Try the free calculators"). Rebuild `/pricing` as one card. Replace the settings Subscription tab with a pass status card (fixes the dead "Upgrade" button). Rewrite all "free account / Sign Up Free / No credit card / Free during beta" copy (§3.3 list) to pass copy. Terms §5, privacy payment wording, JSON-LD offer. Signup → checkout flow. "Pricing" in the header on mobile. Price read from `marketing.json` `buyerPass`. | No `Free` / `free account` / `Sign Up Free` / `€19` / `€39` / `€99` in rendered app copy, except the public free-tools labels. An unpaid user gets the paywall on `/evaluate`, and save returns 402 and shows the buy CTA. A paid user sees the expiry in settings. Terms mention a one-time pass and no auto-renewal. Playwright: Stripe test checkout grants access. |
| 4 | **Positioning copy deck + weak-word lint** | 2 | `docs/product/copy-deck.md` with the one-liner, 5 headlines, the 3 outcome lines and the customer-language glossary ("Is this flat a good deal?" in place of "ROI"). Script (pre-commit) that flags §3.2 banned words in `src/**/*.{ts,tsx}` string literals and JSX text, with an allowlist for domain terms. Apply §3.2 fixes not already covered by steps 1 and 3. | Lint runs in pre-commit and CI and passes. 5 headlines are recorded for the #313 test. |
| 5 | **Three-colour tokens** | 3 | Mute `--destructive`. Charts become greys + teal. Logo becomes black + teal. Remove raw blue/green/amber/purple/orange/etc. classes per the §3.1 table (status → icon + text). `LegalDisclaimer` and banners become grey. PDFs and email colours match. Document the exception in `index.css` and the frontend-standards skill. **Split into 2 PRs:** (a) tokens, logo, landing, pricing, auth; (b) app, calculators, charts, PDFs, emails. | `grep -E "(bg|text|border)-(blue|green|emerald|amber|orange|yellow|purple|indigo|rose|cyan|lime|sky|pink)-"` returns 0 hits outside an allowlist. Screenshot diff of `/`, `/pricing`, `/tools/roi-calculator`, `/evaluate`, `/dashboard` reviewed. Contrast ≥ 4.5:1. |
| 6 | **Landing: one idea, one CTA** | 4 | Hero rewrite (§2.1) with a real result visual above the fold. Evaluation-first calculators section. Features cut to 3 outcomes. How-it-works becomes 3 steps. Comparison loses its CTA. Remove "See How It Works" duplicates. All landing CTAs = "Check a flat for free". Header CTA aligned. | Exactly one primary-variant CTA per viewport section (Playwright counts `[data-primary-cta]`). Hero headline ≤ 10 words. Lighthouse LCP not worse than today. |
| 7 | **App screens: one idea, one CTA** | 4 | `/evaluate` two-step layout with a verdict card on top and "Save this property" as the only primary. Dashboard reduced to "Your properties" + one CTA (journey secondary, quick actions removed, wizard cut). `/calculators` customer names, and Property Evaluation links to `/evaluate`. Journey "Open next step". CTA text per §3.4. | One primary CTA per screen (Playwright on `/dashboard`, `/evaluate` before and after the result, `/calculators`). All §3.4 rows applied. |
| 8 | **Try-before-buy demo** | 6 | Landing hero opens the evaluation with sample listing data, no API writes. The free headline result is visible, and the full report is locked behind "Unlock the full report – EUR 89" (split per §5 Q2). | The demo works logged out with network writes blocked. The locked section shows the buy CTA. The `tax` disclaimer is visible. #313 event `demo_result_viewed` fires. |
| 9 | **Share: verdict card, OG images, footer** | 7 | Shared evaluation page: verdict card + red flags + "Check your own flat for free". Image endpoint for share OG (no address). Build-time OG for `/tools/*`, laws, glossary, articles. New default OG. Shareable footer line + share links. **2 PRs:** (a) shared page + dynamic OG; (b) static OG set + footer. | Every public route has a unique `og:image` where planned (Playwright reads the meta). The OG image is readable at 300×157. The share image contains no address. |
| 10 | **Trust** (blocked on founder) | 8 | Founder screen recording on landing and pricing. Real testimonials from #320 (mount `TestimonialsSection`). Named-competitor comparison with dated, sourced, like-for-like features (UWG §6). Decide P32 positioning. | Each testimonial has stored consent and a source. Each comparison cell has a source URL and a check date in `marketing.json`. Legal review signed off. |
| 11 | **Emails** | 2, 3, 7 | Verify, reset, notification and digest: one idea, teal button, CTA per §3.4, footer with one-liner + Imprint link + address. Digest becomes "Your properties this week". Delete the legacy `reset_password` template if unused. | Rendered email snapshots. The unsubscribe link is still present in notification and digest. |
| 12 | **QA + measurement** | 9 | Playwright suite: one primary CTA per route, "Pricing" in the header on all public pages (mobile too), no banned words in rendered copy, OG tags per route, disclaimers present on the RDG/StBerG list (§1.3), no flagged-off feature names rendered. Before/after funnel via #313. | Suite green in CI. Funnel dashboard shows landing → demo → checkout. |

## 5. Open questions for the founder

1. **P32, price vs competitors:** EUR 89 was chosen. Do we have verified competitor prices to claim "priced above" (or not mention price at all)? The spec range was EUR 99–149.
2. **Free result split on the public evaluation tool:** what's free (proposal: monthly cashflow, cash needed, yield, top red flag) and what needs the pass (multi-year model, all red flags, PDF, save, share, exposé email)?
3. **Landing primary CTA:** demo first ("Check a flat for free", proposed) or buy first ("Buy now – EUR 89")?
4. **Journeys and the viewing checklist in the MVP:** keep them in the sidebar as pass features, or hide them behind a flag to sharpen "do one thing" (P11)?
5. **Rent vs. Buy public tool:** keep it as an SEO page although it's not one of the 5 MVP calculators?
6. **Mortgage and bank-account guides:** OK to move them to the public layout (they are prerendered for SEO but redirect anonymous visitors to login)?
7. **Signup "Residency Status" field:** drop it to shorten the path to payment?
8. **Task #312 text** in `tasks.json` still describes Good/Better/Best (EUR 89/149/249). Should it be updated to the single pass as part of the #312 PR?
