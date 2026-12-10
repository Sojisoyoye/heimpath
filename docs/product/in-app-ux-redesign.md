# In-app UX redesign: from "AI-designed" to calm and specific

Research and proposal, 2026-12-10, against `origin/main` @ `1476296`. No code changes in this
PR. It builds on `docs/product/viral-principles-audit.md` (the audit). Where the two differ, the
audit's founder decisions (§1.2, §5) and legal constraints (§1.3) win.

**Summary.** The logged-in app reads as AI-generated for six reasons:

1. It opens in **dark mode** by default.
2. Every element sits in the **same rounded, shadowed card**, at equal weight.
3. **Colour is spread across ten hues** with no meaning.
4. There is **an icon on every heading and row**.
5. The **numbers never become the hero**. The evaluation result is a ledger, not an answer.
6. The **copy is generic tool language** ("Property Evaluation Calculator", "Quick Actions",
   "Getting Started").

The fix is mostly subtractive:

- white background;
- one typeface with character, plus tabular figures;
- hairlines instead of cards;
- teal only on the one primary button;
- a verdict sentence with the number in it;
- four destinations in the navigation.

Two mockups show the direction:

- `docs/product/mockups/dashboard.html`;
- `docs/product/mockups/evaluation-result.html`.

A denser alternative for the result screen is `docs/product/mockups/evaluation-result-dense.html`.

---

## 1. What I looked at

I ran the app locally from `origin/main` on a throwaway database, logged in as the local
superuser (who has paid access) and as a second user without a pass. I captured each screen at
1440×900 and 393×852 with deviceScaleFactor 1, in the default dark theme and in light mode, plus
the mockups. The screenshots were reviewed separately and are not committed.

The screens are:

- `dashboard`, plus `dashboard-empty` (dark only) and `dashboard-unpaid`;
- `evaluate-before` and `evaluate-after`;
- `evaluate-unpaid-after`;
- `journey-new`, `journey-quickstart` and `journey-plan`;
- `calculators`;
- `settings-plan-paid` and `settings-plan-unpaid`;
- `pricing` and `landing`;
- `nav-open-mobile`.

The sample listing was Gohlis-Süd, Leipzig, 62 m², €189,000, €9.40/m² cold rent, €50 parking,
Hausgeld €160 passed to the tenant and €75 not, 80% loan at 3.6% interest with 2% repayment.
The app's result is **−€89.17/month after tax**, €57,777 cash needed and a 3.7% gross yield,
with 3 red flags. The mockups reuse these exact numbers.

I also read:

- `index.css` (tokens);
- `components/ui/{card,badge,button}.tsx`;
- `AppShell.tsx` and `Sidebar/AppSidebar.tsx`;
- `Dashboard/*`;
- `PropertyEvaluationCalculator/*`;
- `Journey/JourneyPlan/*`;
- `routes/_layout/{calculators,settings}.tsx`;
- `Pricing/PassUnlockPanel.tsx`;
- the `ui-ux-designer` and `frontend-standards` skills.

---

## 2. Research

**Method note.** Web pages could not be opened from this session: WebFetch hosts don't resolve,
for example linear.app and dev.to. All sources below come from search-result summaries. Treat the
quoted details as indicative and check the originals before quoting them externally. Allowing
those hosts in the session's network settings would let a follow-up read the full posts.

### 2.1 What makes an app read as "AI-generated" or "default shadcn/v0/Lovable" (2025–2026)

Designer write-ups converge on one cause. AI builders ship the same defaults, and products that
keep them look interchangeable. One source names the stack: Inter (or Geist) for type, shadcn for
components, Lucide for icons and Tailwind's default spacing. Lovable, v0 and other AI coding tools all
ship it ([21st.dev][s1], [DEV: fix the AI-generated look][s2]). Critics call the result "fluent"
rather than ugly: competent, average and anonymous ([UX Collective: fluent][s3],
[Built In: AI slop era][s4]). The concrete tells:

| # | Tell | Source |
|---|---|---|
| 1 | Purple-to-blue (or blue-to-teal) **gradient text or backgrounds** | [s1], [s2], [UX Collective: Purple][s5], [DEV: AI purple problem][s6] |
| 2 | **Default font at default weights**: Inter (Lovable look) or Geist (v0's default), bold 700 headings with tight tracking, a stock Tailwind size scale rather than a modular one | [s1], [s7], [v0 Geist default][s8], [shadcn vs Lovable tokens][s9] |
| 3 | **Uniform rounded cards with soft shadows everywhere**, often in a 3-up grid of equal weight | [s1], [s7], [Kosta Canatselis: Spot the slop][s10] |
| 4 | **Icon over or beside every title**, often in a pastel tile ("icon-in-coloured-square") | [s1], [s10], [Anti-slop ban list][s11] |
| 5 | **Pill badge above the headline** and badges on everything | [s1], [s11] |
| 6 | **Generic copy** that could sit on any product, numbers that mean nothing, placeholder testimonials | [s1], [s4], [utsubo: 12 trust signals][s12] |
| 7 | **Template layouts**: centred hero with two CTAs, feature-card grid, dashboard of widgets | [s7], [saasui.design][s13] |
| 8 | **Too many accent colours** used decoratively instead of for meaning | [s5], [s11] |
| 9 | Empty-state **illustration packs**, blobs, decorative charts | [s4] |
| 10 | Flows that are technically correct but have **no point of view**: everything shown, nothing decided | [s4], [UX Collective: de-slopify][s14] |

The recommended fixes are the same across sources:

- change the defaults first (typeface, primary colour, radius);
- use real product data instead of placeholders;
- reintroduce density, asymmetry and a single point of view ([s4], [s14]).

### 2.2 What admired products do instead

| Theme | What they do | Examples and sources |
|---|---|---|
| **Typography carries the hierarchy** | One typeface, few weights, a display cut for headings, regular for UI. Light or regular weights at large sizes rather than bold. Tabular figures for money. | Linear moved headings to Inter Display in its 2024 redesign ([Linear: how we redesigned the UI][s15]). Stripe uses Söhne at light weights for display and `tnum` on financial data ([Stripe style extraction][s16], [Stripe dashboard breakdown][s17]). Trade Republic's 2022 redesign led with a more compact typeface to fit more on the home screen ([mobiflip][s18], [basic thinking][s19]). |
| **Colour restraint** | Neutral UI. One accent. Colour reserved for status. | Mercury: "no aggressive accent colors, no promotional oranges, no engagement-bait purples… a deliberate design choice for a financial dashboard" ([925 Studios: Mercury][s20]). Stripe: hierarchy from type and whitespace, monochrome sparklines, colour only for status ([s17]). Trade Republic: black, white and one green ([Dribbble study][s21]). Linear 2024 reduced chroma and blue in its colour system ([s15]). |
| **Calm density** | Keep information dense but lower the visual weight of chrome (nav, separators) so the work area leads. | Linear 2026, "A calmer interface for a product in motion": softer borders, lower-contrast separators, a more compact header ([Linear: behind the latest design refresh][s22]). |
| **Numbers as the hero** | The one number the user came for is the largest thing on screen, with context underneath. Uncertainty is shown, not hidden. | Mercury "treats money with visual calm" ([AdminLTE fintech examples][s23]). Zillow shows a value range under the Zestimate and suppresses the estimate when uncertainty is too high ([Zillow: Neural Zestimate][s24], [Zillow: Zestimate][s25]). |
| **Progressive disclosure** | Show the answer, then let people open the working. | Nielsen's principle: basics first, expert detail on demand ([IxDF][s26], [Jakob Nielsen][s27]). |
| **One primary action** | Each screen has one filled button. Everything else is outline or a text link. | Audit P22. Stripe and Mercury keep one primary action per view ([s17], [s20]). |
| **Mobile navigation** | Hiding the main navigation behind a hamburger nearly halves discoverability and slows tasks, on mobile as well as desktop ([NN/g: hamburger menus][s28], [NN/g: hidden navigation][s29]). A bottom tab bar of 3–5 items is the platform norm ([Apple HIG: tab bars][s30], [Adobe Spectrum: iOS tab bar][s31]). | Revolut, Monzo and Trade Republic all use bottom tabs. |
| **Checklists that don't overwhelm** | Show the next action and a progress bar. Break the work into small chunks. Pre-fill progress where honest. | [Appcues: brains love checklists][s32], [Usetiful: reduce cognitive load][s33], [Userpilot: progress bars][s34]. HeimPath's v3 journey plan already follows this. |

### 2.3 Patterns for "is this deal good?" and for multi-step plans

**Verdict screens**

- **Answer first, in words, with the number inside the sentence**: "This flat costs you €89 a
  month." Then 3–4 supporting numbers, then the working in a disclosure.
- **Name what is uncertain and how sure you are.** HeimPath can't give a market valuation (UWG
  §5, decision d). The verdict must restate what the user's own inputs imply ("after tax",
  "on your assumptions"), never an opinion such as "great deal".
- **Turn risks into questions.** HeimPath's red flags already carry an "Ask:" line. That is the
  distinctive part, so lead with it ("3 things to ask before you make an offer"), rather than
  showing a wall of amber boxes.
- **One action after the answer: save.** Share, PDF and the exposé email come after it as quiet
  actions.

**Multi-step plans**

- Show one step at a time, with a single CTA on the step and a step list as orientation.
- Show the progress count ("Step 2 of 7").
- Keep reading optional ("Learn more").
- Avoid phase colours. Position and a black current marker carry the state.

---

## 3. Diagnosis: the AI-generated tells in HeimPath, ranked by impact

Line numbers refer to `1476296`.

| Rank | Tell | Evidence | Why it matters |
|---|---|---|---|
| 1 | **Dark mode is the default** | `frontend/src/main.tsx:45` `<ThemeProvider defaultTheme="dark">`. Every new user lands in shadcn's neutral-zinc dark theme (see the screenshots reviewed separately). | This is the most "template" surface there is, and it contradicts decision c ("black text, white background"). It also gives property finance a gamer/dev-tool mood. |
| 2 | **Everything is a card, at equal weight** | `components/ui/card.tsx:10` (`rounded-xl border py-6 shadow-sm` on every card). The dashboard stacks 8 cards (`DashboardPage.tsx:618–678`: Getting Started, My Properties, Quick Actions, Journey, Budget Check, Target Date, Calculations, Bookmarked Laws). `/evaluate` has 9 (inputs ×4, Evaluation, Red Flags, Save, Exposé, cashflow chart, AfA, Saved Evaluations). Hover shadows on static cards: `DashboardPage.tsx:421,471,526`. | No hierarchy. The user's properties, the core object, sit in card 2 of 8. |
| 3 | **Rainbow colour with no meaning** | 1,705 raw palette classes in `src` (`grep -Eo "(bg\|text\|border)-(blue\|green\|…)-[0-9]+"`). Pastel section headers: `common/constants/propertyEvaluation.ts:53` `SECTION_COLORS` (yellow, green, orange, purple and **red for the neutral "Evaluation" header**). Grade badges in 5 hues: `EvaluationSection.tsx:36–44`. Red flags in red, amber and sky: `RedFlagsCard.tsx:23–45`. Phase colours: `common/constants/index.ts:52`, `JourneyRingChart.tsx:28–43`. Activity icons in 5 hues: `AppShell.tsx:127–135`. Quick-action icons in 4 hues: `DashboardPage.tsx:312–347`. Cashflow box in green or red: `EvaluationSection.tsx:296–323`. Amber disclaimer box and banners. | This is the audit's colour finding (§3.1, P2). Visually it is the loudest "AI" signal after dark mode. |
| 4 | **Brand split and gradient headline** | Blue logo tile and "Path" (`Common/Logo.tsx:21,36`) against a teal action colour. Blue-to-teal gradient text in the hero (`Landing/HeroSection.tsx:64`). Mono pills with coloured dots in the hero. | The gradient text is the most cited single tell ([s1], [s5]). Two brand colours read as an unbranded template. |
| 5 | **An icon on every heading, row and tab** | Lucide is imported in 252 files. Icons sit in card titles (`DashboardPage.tsx:209,425,475,530`), page H1s (`settings.tsx:255`, `calculators.tsx:535`), every input-section header, and icon tiles (`calculators.tsx:338` `bg-primary/10` tiles; 27 such tile patterns in `src`). A **crown** marks the Plan tab (`settings.tsx:271`). Settings tabs on mobile are icons only. | Icons add noise without information. The crown is a stock "premium" trope. |
| 6 | **No hero number and no verdict** | The result is an accounting ledger: about 30 rows of equal weight. "−89,17 € / month" sits at 24px in a red bordered box (`EvaluationSection.tsx:296–323`). The only verdict ("Investment Score: Poor") is a tiny badge at the bottom of the card. The screen title is the tool name, "Property Evaluation Calculator" (`PropertyEvaluationCalculator.tsx:588`). Inputs and results sit side by side with equal weight. | The core promise ("know if a flat is worth buying") never becomes a sentence. Users have to read accounting to find the answer. |
| 7 | **Several teal buttons per screen, plus duplicate navigation** | Dashboard: "Add property", journey "Continue", Getting Started rows, and Quick Actions that repeat the sidebar. `/evaluate`: "Import from listing", "Save Evaluation" and "Copy email" are all filled teal. A floating teal feedback button sits on every screen (`Feedback/FeedbackDialog.tsx:72`) and overlaps content and the mobile result bar. The header holds search, an activity history with a badge, notifications with a badge, and the avatar (`AppShell.tsx:311–326`). | This breaks P22. Badges and a FAB create urgency where there is none. |
| 8 | **No typeface, default weights, unformatted numbers** | No web font is loaded. The body stack is `-apple-system, "Segoe UI", Roboto…`, so the app looks different on every OS. Headings are `font-bold tracking-tight` everywhere. There are no tabular figures. Money shows cents in headline numbers ("−89,17 €") and German formatting ("189.000 €") inside an English UI, while pricing uses "€89". | Typography is the cheapest identity lever, and it is unused. Mixed number formats undercut trust in a numbers product. |
| 9 | **Generic tool copy** | "Welcome back, admin@example.com" (greeting with the raw email, `DashboardPage.tsx:88–92`). "Getting Started · Complete these steps to get the most out of HeimPath" (`GettingStartedChecklist.tsx:160–166`, a weak word per the audit). "Quick Actions". "Financial Calculators · Plan your property investment with our financial tools" (`calculators.tsx:537–540`). "Manage your account settings and preferences" (`settings.tsx:260`). "Evaluation", "Cashflow per Month", "11-Year KPI Summary". | This breaks P14 (customer language) and P9 (copy only the founder could write). |
| 10 | **Filler cards, empty states and decorative charts** | Empty "Budget Check", "Target Date", "Calculations" and "Bookmarked Laws" cards on the dashboard. A 0% donut with a 5-colour legend (`JourneyRingChart.tsx`). A centred big-icon empty state (`DashboardPage.tsx:167–193`, `EvaluationSection.tsx:224`). | These fill space instead of helping the next decision. |
| 11 | Mobile shell | No logo in the mobile header. Main navigation is hidden behind the sidebar trigger. Four icon buttons sit top right. The fixed result bar (`PropertyEvaluationCalculator.tsx:297`) and the FAB collide. | Hidden nav halves discoverability ([s28]). |
| 12 | Accessibility of the action colour | `--primary` `oklch(0.598 0.107 182.5)` ≈ `#009485` carries white button text at **3.77:1**, below WCAG AA 4.5:1 for 14px text. | It is a defect as well as a look. Darkening the teal fixes both. |

**What is already good and should be kept:**

- The **v3 journey plan**: one focused step card, one CTA, a quiet step list, "Learn more"
  disclosure and reading time (`JourneyPlan/PlanStepCard.tsx`). It only needs the new tokens.
- The **red flags' "Ask:" lines**. This is HeimPath's most distinctive content.
- The **mobile result bar** idea. The quick start ("one question, then Create my plan") is
  also good.
- **Pricing and the settings pass card**: one card, one price, no tiers. Only styling and the
  crown icon need to change.

---

## 4. Design direction: "calm and specific"

### 4.1 Principles (for every screen)

1. **White page, black text, one teal button.** Teal means "the next thing to do" and nothing
   else. Muted red means loss, high risk, error or delete, and nothing else.
2. **One idea per screen, said as a sentence.** The H1 is the answer or the job ("This flat
   costs you €89 a month", "Your properties"), never the tool name.
3. **Numbers are the hero.** The number the user came for is the largest text on screen, with
   tabular figures, a sign and no cents.
4. **Hairlines, not boxes.** Group with space and 1px lines. A card only when something is
   literally a separate object (a dialog, the pass offer).
5. **Answer first, working on request.** Verdict, then 4 numbers, then risks as questions, then
   the breakdown and the 11-year model in disclosures.
6. **Say what we know, and how.** "After tax, on your numbers." No adjectives, no claims we
   can't source (UWG §5). The disclaimer stays, styled grey.
7. **Icons only where they replace a word**: navigation, a close button, the info dot. Never
   decoration on headings.
8. **Four places to go.** Properties, Buying plan, Calculators, Learn. Everything else lives in
   the account menu.
9. **Mobile is the same product.** Bottom tabs, a sticky primary action, no hover-only
   information.

### 4.2 Typography

**Recommended typeface: Instrument Sans** (SIL OFL 1.1, Google Fonts, has `tnum` tabular
figures; [GitHub][s35], [Google Fonts][s36]). It is a slightly narrow grotesk with more character
than Inter. It is not the default of any AI builder, and its narrow figures suit dense money
tables. Self-host it with `@fontsource-variable/instrument-sans`. **Do not hotlink Google Fonts**:
a German court (LG München I, 20 Jan 2022, 3 O 17493/20) held that dynamic Google Fonts embedding
without consent breaches the GDPR. The mockups hotlink only for convenience.

| Option | Licence | Verdict |
|---|---|---|
| **Instrument Sans** (recommended) | OFL 1.1 ([s35]) | Distinct, free, has tabular figures. One family for the UI and headings. |
| Inter + Inter Display | OFL 1.1, Display cut since v4.0 ([rsms/inter releases][s37]) | Safest switch. But Inter is the Lovable/AI default ([s1], [s9]), so the de-AI effect has to come from everything else. |
| IBM Plex Sans | OFL ([Wikipedia: IBM Plex][s38]) | Trustworthy and technical, but corporate-IBM in tone and heavier at UI sizes. |
| Geist | OFL 1.1 ([vercel/geist-font][s39]) | **Avoid**: v0's default font ([s8]), so it signals "made with v0". |
| Satoshi, General Sans (Fontshare) | ITF Free Font licence; one licence note says public hosting of the files is restricted ([s40]) | **Avoid** for a self-hosted product until the terms are confirmed on fontshare.com/terms. |

**Scale** (px, line-height in brackets):

| Token | Size | Weight | Use |
|---|---|---|---|
| `display` | 44 (1.08), 34 on mobile | 600, tracking −0.025em | Verdict sentence on the result screen only |
| `h1` | 32 (1.15), 28 on mobile | 600, −0.02em | Page title |
| `h2` | 20 (1.3) | 600, −0.01em | Section title |
| `num-lg` | 24 (1.2) | 500, tabular | KPI values |
| `body-lg` | 18 (1.5), 16 on mobile | 400 | Verdict explanation |
| `body` | 15 (1.55) | 400 | Default text, table rows |
| `small` | 13–14 (1.45) | 400–500 | Labels, metadata, buttons (14/500) |
| `micro` | 12 | 500 | Column headers, tags |

Use weights 400, 500 and 600 only, with **no 700**. Set
`font-variant-numeric: tabular-nums` on every money and percentage value; a `.num` utility and
the Table component can carry it.

**Number format:** English (`en-IE`) everywhere in the app, matching pricing:

- "€189,000" with no cents in headlines and lists;
- cents only inside the monthly breakdown;
- a real minus sign (U+2212);
- an explicit "+" on positive cashflow.

German formatting stays in the German exposé email.

### 4.3 Colour tokens (implements audit decision c)

| Token | Value | Contrast on white | Use |
|---|---|---|---|
| `--foreground` (ink) | `#111113` | 18.9:1 | Text |
| `--muted-foreground` (ink-2) | `#5b5b63` | 6.7:1 | Secondary text |
| `--ink-3` (new) | `#71717a` | about 4.8:1 | Labels, metadata (the mockups use `#8b8b93`, which is 3.4:1, too light for 12–13px; tighten it) |
| `--border` | `#e8e8eb` | — | Hairlines |
| `--muted` / `--secondary` / `--accent` | `#f6f6f7` | — | Hover, table header, disclaimer fill |
| `--primary` | **`oklch(0.53 0.095 182.5)` ≈ `#007d70`** (from `0.598 0.107`) | **5.0:1** (today 3.8:1) | The one primary button, active progress, focus ring |
| `--destructive` | `oklch(0.55 0.15 27)` ≈ `#b9463f` | 5.2:1 | Losses, high risk, errors, delete. Never as a fill behind text. |
| `--chart-1…5` | ink, `#a1a1aa`, `#d4d4d8`, teal, muted red | — | Greys for context, teal for the user's series, red only for losses |
| `.dark` | Keep as an opt-in under Appearance | — | Same mapping, desaturated |

### 4.4 Spacing, radius, borders, shadows, icons

- **Spacing:** 4px base. Page side padding is 32px desktop and 16px mobile. Sections are 48–56px
  apart, rows 16–18px vertically. Content max-width is 1040px for lists and 760px for reading
  screens (result, plan step). Today's `max-w-7xl` (1280px) spreads cards too wide.
- **Radius:** `--radius: 0.5rem` (8px) for buttons, inputs and dialogs. 4px for tags. Cards lose
  `rounded-xl`.
- **Borders vs shadows:** 1px hairlines for structure. **No `shadow-sm` on cards or `shadow-xs`
  on buttons.** Shadows only on floating layers: popover, dialog, toast and the sticky mobile bar
  (a top border is enough there).
- **Icons:** Lucide stays, at 1.5px stroke and 16–20px, in ink or ink-2, never coloured and never
  in tiles. Allowed in navigation, form affordances (info, chevron, close) and the disclaimer.
  Removed from H1s, card titles, section headers, quick lists and tabs with text. A small black
  wordmark with a teal bar replaces the blue logo tile.
- **Tags/badges:** text in a 1px border, 4px radius, ink-2. A `risk` variant uses red text and
  border. No filled pastel pills.

### 4.5 App navigation

**Recommendation:** a **top bar on desktop** and a **bottom tab bar on mobile**, each with the
same four destinations.

| Slot | Desktop top bar | Mobile |
|---|---|---|
| Left | Wordmark → `/dashboard` | Wordmark |
| Destinations | **Properties** (`/dashboard`; `/evaluate` sits under it), **Buying plan** (`/journeys`, with the viewing checklist inside the plan), **Calculators**, **Learn** (laws, glossary, articles, city, mortgage and bank guides) | Bottom tabs: Properties · Plan · Calculators · Learn |
| Right | Pass status ("Pass active until 9 Dec 2027"). Unpaid users get a text link "Get the pass – €89", never teal. Account menu (avatar). | Avatar opens the account sheet |
| Account menu | Settings, Pass & billing, Notifications (a dot when unread), Appearance, Send feedback, Imprint, Log out | Same as a sheet |
| Removed from the header | Search (moves into Learn), Activity history (deleted: no user job), floating Feedback button (moves into the account menu and footer), notification badge counts | |

- **Built (phase 4):** the shell went further than the table in two places. The Cmd+K / Ctrl+K
  shortcut that opened global search is gone with the header search; search is reached from
  Learn. The unread indicator is gone too: Notifications in the account menu has no dot, so no
  part of the shell shows an unread count or marker.

Why not keep the sidebar?

- With four destinations, a 256px sidebar costs width and reads as an admin template.
- A top bar gives tables and the verdict room.
- The mobile hamburger hides navigation ([s28]).

The alternative, if the founder expects many more sections, is a **slim sidebar** of 4 items plus
a collapsed "Learn" group, with no icons tinted and the same bottom tabs on mobile. Admin moves
into the account menu for superusers.

### 4.6 Screen by screen

Each screen has one teal button and is described by its purpose, primary action, layout and what
to remove.

#### Dashboard → "Your properties" (mockup: `dashboard.html`)

- **Purpose:** see every flat you checked, compare them, check the next one.
- **Primary action:** "Check a new flat" → `/evaluate`. (The audit wording "Evaluate a new
  property" is also fine. Pick one in the copy deck, audit step 4.)
- **Layout:**
  - H1 "Your properties", with the subline "4 flats checked. The last one on 9 December."
  - A **table** with columns Flat (name and m² · state · date), Price, Cash you need, **Per month
    after tax** (the hero column: signed, red when negative, with a plain-words line "You top
    up" or "Pays for itself"), Gross yield, and To check (a red dot for high risk only).
  - Rows open the saved evaluation.
  - On mobile the table becomes stacked rows, with the monthly figure top right.
  - Below the table, one quiet row: "Your buying plan · Next: Get your financing ready · Step 2
    of 7" with an outline "Open step 2".
- **Empty state:** no illustration. H1 "Check your first flat", the single sentence "Paste a
  listing or type in the price and rent. You'll see the monthly cost, cash you need and what to
  ask the agent." and the teal button.
- **Remove:**
  - the Getting Started checklist (the first evaluation *is* onboarding);
  - Quick Actions;
  - the journey donut and phase legend;
  - the Budget Check and Target Date cards (move them into the plan);
  - the Calculations and Bookmarked Laws cards (move them into Calculators and Learn);
  - the greeting with the email;
  - the activity history.
- **Data:** `ev.cashflowAfterTax`, `purchasePrice` and `grossRentalYield` already exist on the
  list. Cash needed (`equity`) and the red-flag count need adding to the list response.
- **Built (phase 5):** the list response carries `cash_needed`, `red_flags_high`,
  `red_flags_total` and `red_flags_hidden`, read from the stored results (rows saved before red
  flags were stored are recomputed from their inputs on read and the missing keys saved; a row
  that can't be computed shows "–" rather than failing the list). **Without a pass** the counts cover the
  top red flag only, the same free part the result shows, and the To check column adds "N more
  with the pass" from `red_flags_hidden` (the count `/calculate` already returns as
  `hidden_red_flags`). The severities of the hidden flags are never sent. Rows open
  `/evaluate?evaluation=<id>`.

#### Evaluate (mockups: `evaluation-result.html`, recommended; `evaluation-result-dense.html`, alternative)

Two steps on one route (audit row 7).

1. **Step 1, "Check a flat".**
   - **Purpose:** get the numbers in.
   - **Primary:** "Fill in from a listing" (paste a link, text or PDF; pass users). Without the
     pass, or when the user prefers it, the form is the step and the primary is "See the result".
   - **Layout:** one column, max 640px, four plain sections (The flat, Rent, Running costs,
     Loan). Section titles are text only. Advanced fields (fees, tax, forecast) sit behind
     "Change assumptions".
   - **Remove:** pastel headers and the "Property Evaluation Calculator" H1. The result panel
     no longer sits beside an empty form.
2. **Step 2, the result.**
   - **Purpose:** answer "is this flat worth it for me?"
   - **Primary:** "Save this property".
   - **Layout (calm):**
     - context line (area · rooms · m² · price · purpose);
     - the **verdict sentence** as display text ("This flat costs you €89 a month." or "This
       flat pays for itself, with €2 a month left over.");
     - one explanatory sentence;
     - actions: Save (teal), "Change the numbers" (outline), "Download PDF" and "Share link"
       (text);
     - a 4-number strip: Cash you need, Per month after tax, Gross yield, Price vs. yearly rent;
     - "**3 things to ask before you make an offer**" (numbered red flags with tags: High risk in
       red, Check and Ask neutral);
     - "How the €89 adds up" (the monthly breakdown);
     - "Over 11 years" in a disclosure (greyscale chart, teal or red series);
     - "Ask the agent for the documents" (outline "Write the email");
     - the disclaimer, styled grey with its text unchanged.
   - **Mobile:** a sticky bar with the result and the Save button.
   - **Remove:**
     - the grade badge with 5 colours. If a score stays, show it as one word in ink, with how it
       is computed one click away;
     - the 30-row ledger as the first thing you see;
     - the coloured cashflow box;
     - the three teal buttons;
     - Saved Evaluations under the result (they live on the dashboard);
     - the amber disclaimer box.

**The two directions:**

- **A, calm editorial** (recommended): one column of answer-first reading. It suits the
  persona, a foreigner making a first, anxious €200k–€400k decision, and it is the screen people
  will screenshot and share (P19, the share card in audit row 9).
- **B, dense fintech:**
  - inputs in a left rail, editable in place;
  - the verdict, 6 KPIs, monthly and tax breakdowns and the 11-year table in the middle;
  - flags on the right.
  - It is faster for investors comparing several flats, but it is less shareable and harder on
    mobile.
- **Suggestion:** ship A. Offer B's layout later as a "Show all numbers" view for pass users if
  #313 analytics show heavy input editing.

#### Unlock panel (paywall) on the result

- **Purpose:** show what is free and what the pass adds, on the same screen.
- **Primary (unpaid):** "Unlock the full report – €89", the only teal button on the screen.
  Save becomes outline and opens the same offer.
- **Layout:**
  - the free verdict, the 4 numbers and the top red flag stay visible (audit §5 Q2);
  - below them, a hairline section "In the full report", listing what is behind the pass:
    - "2 more things to ask";
    - "How the €89 adds up";
    - "11-year view";
    - "PDF and share link";
    - "Exposé email in German";
  - each locked line is greyed with a small lock, and its content is shown blurred-out as
    real-shaped placeholder rows, not a stock illustration;
  - one line under the button: "One-time, 12 months, incl. VAT. No subscription." (PAngV).
- **Remove:** the boxed `bg-muted/40` panel with a bullet list (`PassUnlockPanel.tsx:34–54`) and
  "Get the HeimPath Pass" (it doesn't say what happens next).

#### Journey plan ("Buying plan")

- **Purpose:** know the next step of the purchase.
- **Primary:** the step's own CTA (for example "Calculate my total cost"). "Next step" stays
  outline (already the case).
- **Layout:** keep the v3 structure. Restyle:
  - drop the card border around the step and use a 760px reading column;
  - step list in ink with a black filled current marker;
  - progress as 7 thin segments (as in the dashboard mockup) instead of a bar plus "0 of 7 done";
  - "15 sec read" as ink-3 metadata;
  - the disclaimer in grey;
  - the viewing checklist reached from step 3 ("Find and evaluate a flat") and as a tab inside
    the plan, not as a top-level destination.
- **Remove:** the PartyPopper icon; the trash icon next to the H1 (move it to a "…" menu); the
  amber disclaimer.

#### Calculators hub

- **Purpose:** answer one money question quickly.
- **Primary:** none on the hub. Each row is a link, and each calculator's own button is its
  primary ("Show my total cost").
- **Layout:**
  - H1 "Calculators";
  - one list of rows, each a question in customer words with a one-line answer preview:
    - "What will I pay on top of the price?";
    - "Will a bank lend to me?";
    - "What will my monthly payment be?";
    - "What rent can I charge?";
  - "Is this flat a good deal?" links to `/evaluate` (audit §2.7).
- **Remove:**
  - the icon tiles and the H1 icon;
  - "Financial Calculators · Plan your property investment with our financial tools";
  - the two category headings (5 items don't need groups);
  - card borders, which become hairline rows.

#### Settings → "Pass & billing"

- **Purpose:** see whether the pass is active and until when, and extend it.
- **Primary:**
  - unpaid: "Buy now – €89 for 12 months" (BGB §312j wording);
  - paid: "Extend by 12 months" as **outline**, because nothing is urgent;
  - grandfathered subscribers: "Manage subscription".
- **Layout:**
  - text tabs (Profile · Pass & billing · Notifications · Security) without icons. On mobile
    they become a list of rows that each open a page, not 4 icon-only tabs;
  - pass status as a sentence: "Your pass is active until 9 December 2027." or "You don't have
    a pass yet.";
  - what it unlocks as a plain list;
  - the consent and withdrawal text unchanged.
- **Remove:** the crown icon; the "Settings" H1 icon; "Manage your account settings and
  preferences"; the boxed status card above a second boxed offer card (one block is enough).

### 4.7 Microcopy tone

- **Plain, second person, concrete.** Say "Cash you need", not "Total Equity Invested". Say
  "Per month, after tax", not "Cashflow after Taxes". Say "Price vs. yearly rent", not
  "Factor of Cold Rent vs. Price". Use the German term once, in brackets, where buyers will meet
  it: "repair fund (Erhaltungsrücklage)".
- **Verdicts restate the user's numbers.** "This flat costs you €89 a month." is fine. "Great
  investment!" is not.
- **Buttons say what happens next** (P28): "Check a new flat", "Save this property", "Open step
  2", "Write the email", "Unlock the full report – €89".
- **No greetings, no exclamation marks, no emoji, no weak words** (audit §3.2). Write empty
  states as an instruction plus one action.
- **Errors say what to do:** "Enter the living space to see the rent." rather than "Invalid
  input".

### 4.8 Motion

- Keep it quick and functional: 120–180ms ease-out for hover and press, 200ms for disclosure
  open and close, no bounce.
- When the result appears, use a 200ms fade and 4px rise on the verdict block only. **No
  counting-up numbers** (they look like a slot machine on a loss).
- Route changes use no page transitions. Use skeleton rows in the real table shape, not
  shimmering cards.
- The existing checkbox draw animation (`index.css` `checkmark-draw`) is fine. Drop
  `checkbox-bounce`.
- Respect `prefers-reduced-motion` (already done in `PlanStepCard.tsx:85–91`).

---

## 5. Phased implementation plan

The plan slots into the audit's §4 rows 5–7:

- **Row 5** (three-colour tokens) is extended into a foundation PR with font and component
  restyling.
- **Row 6** (landing one-CTA) stays as defined and picks up the new type and tokens.
- **Row 7** (app one-CTA) is split into per-screen PRs.

PRs are ordered by visible impact per effort.

| # | PR | Audit row | Scope | Effort | Acceptance criteria |
|---|---|---|---|---|---|
| 1 | **Foundation: light default, typeface, tokens** | 5a (extends) | `main.tsx` `defaultTheme="light"` (dark stays under Appearance). Self-host Instrument Sans (`@fontsource-variable/instrument-sans`) and set `--font-sans`. Token values per §4.3 (teal to `oklch(0.53 0.095 182.5)`, muted red, greys, charts, `--radius: .5rem`). A `.num` utility (tabular-nums). Document the colour exception in `index.css` and `frontend-standards`. | S | A new user sees a white app. Computed `font-family` starts with Instrument Sans. Primary button contrast ≥ 4.5:1 (axe). No request to fonts.googleapis.com. Screenshot diff of 5 key screens reviewed. |
| 2 | **Global component restyle** | 5a | `Card`: no shadow, `rounded-lg`, hairline, tighter padding. Add a `Section` (hairline, no box) primitive for in-page grouping. `Button`: one filled variant (primary) plus outline, ghost and link; no `shadow-xs`; sizes 32/40/48. `Badge`: 4px radius, neutral outline default, `risk` variant, no filled pastel. `Table`: hairlines, tabular-nums, right-aligned numeric cells, muted header. `Tabs`: text tabs, no icons. `LegalDisclaimer`: grey fill, info icon, **text unchanged**. Logo: black wordmark and teal bar. Feedback FAB removed; "Send feedback" moves to the account menu and footer. A money formatter (`en-IE`, no cents, U+2212, explicit +). | M | Storybook or Playwright snapshots of Card, Button, Badge, Table and disclaimer. `grep shadow-sm components/ui/card.tsx` is empty. The disclaimer text snapshot is unchanged. No FAB on any route. |
| 3 | **Remove the rainbow from the app** | 5b | Delete `SECTION_COLORS`, `GRADE_COLORS` and phase and activity colour maps. `RedFlagsCard`: tags and text, red only for high risk. Cashflow: sign plus red only when negative. `JourneyRingChart` replaced by segments. Charts in greys and teal. Amber banners grey. PDF and email colours (audit row 5b). | M | The audit's grep returns 0 hits outside an allowlist. Red appears only on negatives, high risk, errors and delete (visual QA list). |
| 4 | **App shell: top bar and bottom tabs** | 7 (new) | New `AppShell`: desktop top bar with 4 destinations, pass status and account menu; mobile bottom tab bar. Remove search, activity and badge counts from the header. Learn hub page (laws, glossary, articles, guides, with search). Viewing checklist moves under Buying plan. Admin goes into the account menu. | M | 4 items in the nav on all routes. Every former sidebar route is reachable in ≤2 taps on mobile. No hamburger on mobile. Footer Imprint is still present (DDG §5). Keyboard nav and skip link work. |
| 5 | **Dashboard → "Your properties"** | 7 | Per §4.6 and `mockups/dashboard.html`. Table and mobile rows, one teal "Check a new flat", plan row, empty state. API: add `equity` and `redFlagHighCount`/`redFlagCount` to the evaluation list. Remove Getting Started, Quick Actions, donut, budget and target cards, saved-items cards. | M | Exactly 1 primary CTA (Playwright counts `[data-primary-cta]`). The table shows the 6 columns with tabular figures. Empty state for a new user. No weak words. |
| 6 | **Evaluate: two steps and the verdict result** | 7 | Step 1 form (one column, plain sections, "Fill in from a listing" as the primary). Step 2 result per §4.6 and `mockups/evaluation-result.html`: verdict sentence generator (pure function, unit-tested: positive, negative, around zero, owner-occupier), KPI strip, red flags as "things to ask", breakdown, 11-year disclosure, exposé row, sticky mobile save bar. Unlock variant for unpaid users. The journey's property-evaluation route reuses it. | L (2 PRs: form, result) | 1 primary CTA before and after the result (Playwright). The verdict sentence matches the computed after-tax cashflow (unit tests). `LegalDisclaimer variant="tax"` is present. The unpaid view shows the free set from audit §5 Q2 and one "Unlock the full report – €89". |
| 7 | **Calculators, settings and the journey restyle** | 7 | Calculators as a question list. Settings → "Pass & billing" with text tabs (mobile: list of pages). Journey plan restyle per §4.6. CTA copy per audit §3.4. | S–M | Customer names on `/calculators`. No crown or tab icons. One primary per screen (Playwright). The journey's step CTA is still the only primary. |
| 8 | **Motion, empty states and copy sweep, plus a guardrail** | 9 (QA) | §4.8 motion. Empty states as instruction plus one action. Weak-word lint (audit step 4) applied to app copy. A Playwright "one primary CTA per route" test and a stylelint/grep rule banning raw palette classes. | S | CI fails on a second primary CTA or a raw palette class in `src/components` and `src/routes`. Reduced-motion is honoured. |
| — | **Landing: one idea, one CTA** | 6 (unchanged) | Do it after PR 1–2 so the landing shares type, tokens and logo. Remove the gradient headline and dotted mono pills (`HeroSection.tsx:64`, pills). The hero shows the real verdict screen from PR 6. Also remove "contract explanations" and "start in 2 minutes", which are still live in the hero (audit P0, step 1). | per audit | per audit row 6 |

**Restyle globally** (tokens, components) versus **restructure per screen**:

| Global (PR 1–3) | Per screen (PR 4–7) |
|---|---|
| `index.css` tokens, font, radius, charts | App shell / navigation |
| `ui/card.tsx`, `ui/button.tsx`, `ui/badge.tsx`, `ui/table.tsx`, `ui/tabs.tsx`, `ui/progress` | Dashboard (new layout) |
| `Common/Logo.tsx`, `LegalDisclaimer`, banners, the feedback trigger | Evaluate (two steps and the verdict) |
| Money formatter, `.num` | Unlock panel |
| Colour maps (`SECTION_COLORS`, `GRADE_COLORS`, `PHASE_COLORS`, activity), charts | Calculators hub, Settings pass tab, Journey plan restyle |

PR 1 and PR 2 alone remove the top four tells (dark default, card soup, no typeface, brand
split), with no layout change. That is the fastest visible win to show the founder.

---

## 6. Decisions for the founder

| # | Decision | Options | Recommendation |
|---|---|---|---|
| 1 | **Typeface** | Instrument Sans · Inter + Inter Display · IBM Plex Sans | **Instrument Sans**, self-hosted. Free (OFL), distinctive, has tabular figures. Inter is the safe fallback if you prefer zero risk. |
| 2 | **Navigation** | Top bar desktop + bottom tabs mobile · slim sidebar + bottom tabs | **Top bar + bottom tabs** with 4 destinations: Properties, Buying plan, Calculators, Learn. |
| 3 | **Result screen direction** | A calm editorial · B dense fintech | **A** now. B as an optional "Show all numbers" view later, if data shows investors want it. |
| 4 | **Dark mode** | Default dark (today) · default light with dark opt-in · light only | **Light default**, dark stays under Appearance (P2, decision c). |
| 5 | **Number format in the app** | German (189.000 €) · English (€189,000) | **English** in the UI, to match pricing and the audience. German in the exposé email. |
| 6 | **Investment score ("Poor", 2.8/10)** | Keep the 5-grade coloured badge · one word in ink with its method shown · drop it | **Drop it from the headline.** The verdict sentence and red flags carry the judgement. If kept, show it in ink with the scoring rules one click away (UWG §5: a score must be explainable). |
| 7 | **Primary CTA wording on the dashboard** | "Check a new flat" · "Evaluate a new property" (audit) | **"Check a new flat"**: shorter, customer words, matches the public "Check a flat for free". Record it in the copy deck (audit step 4). |

---

## 7. Mockups

| File | Screen |
|---|---|
| `docs/product/mockups/dashboard.html` | Your properties (desktop table, mobile rows, bottom tabs) |
| `docs/product/mockups/evaluation-result.html` | Evaluation result, direction A (recommended) |
| `docs/product/mockups/evaluation-result-dense.html` | Evaluation result, direction B |

Screenshots of the mockups at desktop and mobile sizes were reviewed separately and are not
committed.

The files are static and self-contained. They use hand-written CSS instead of the Tailwind CDN,
because the CDN was not reachable from the build session. The CSS custom properties are the
proposed tokens. The font is loaded from Google Fonts for preview only. The numbers are the app's
own output for the Leipzig sample. The other three rows on the dashboard use the app's results
for Berlin-Neukölln (€389,000, 74 m²) and Dortmund-Kreuzviertel (€149,000, 58 m²). Köln-Ehrenfeld
and the per-year rows in direction B are illustrative values consistent with the app's totals.

---

## 8. Sources

[s1]: https://21st.dev/blog/website-not-look-ai-generated
[s2]: https://dev.to/alanwest/how-to-fix-the-ai-generated-look-in-your-frontend-1ahh
[s3]: https://uxdesign.cc/ai-design-isnt-ugly-it-s-fluent-and-that-s-the-problem-131b2f4eb78c
[s4]: https://builtin.com/articles/ai-design-slop-era
[s5]: https://uxdesign.cc/purple-6a6d1786f6c1
[s6]: https://dev.to/jaainil/ai-purple-problem-make-your-ui-unmistakable-3ono
[s7]: https://www.saasui.design/blog/saas-ui-looks-ai-generated
[s8]: https://community.vercel.com/t/design-system-font-keeps-reverting-back-to-default-after-save/26348
[s9]: https://www.webdesignhot.com/design.md/shadcn-ui/diff/lovable-dev/
[s10]: https://world.hey.com/kostac/spot-the-slop-a-ui-designer-s-guide-to-fixing-ai-defaults-4c448c9c
[s11]: https://github.com/Laith0003/ux-skill/wiki/Anti-AI-slop-ban-list
[s12]: https://www.utsubo.com/blog/built-with-ai-trust-signals-2026
[s13]: https://www.saasui.design/blog/saas-ui-looks-ai-generated
[s14]: https://uxdesign.cc/how-to-de-slopify-your-designs-4c40c57c1dc9
[s15]: https://linear.app/now/how-we-redesigned-the-linear-ui
[s16]: https://www.shadcn.io/design/stripe
[s17]: https://www.925studios.co/blog/stripe-dashboard-design-breakdown
[s18]: https://www.mobiflip.de/shortnews/verschlimmbessert-trade-republic-hat-ein-neues-design/amp/
[s19]: https://www.basicthinking.de/blog/2022/02/11/trade-republic-app-2022-neues-design
[s20]: https://www.925studios.co/blog/mercury-design-breakdown
[s21]: https://dribbble.com/shots/23291697-Case-Study-Trade-Republic
[s22]: https://linear.app/now/behind-the-latest-design-refresh
[s23]: https://adminlte.io/blog/fintech-dashboard-design-examples/
[s24]: https://www.zillow.com/tech/building-the-neural-zestimate
[s25]: https://www.zillow.com/zestimate
[s26]: https://ixdf.org/literature/topics/progressive-disclosure
[s27]: https://jakobnielsenphd.substack.com/p/progressive-disclosure
[s28]: https://www.nngroup.com/articles/hamburger-menus/
[s29]: https://www.nngroup.com/articles/hidden-navigation-methodology/
[s30]: https://developer.apple.com/design/human-interface-guidelines/tab-bars
[s31]: https://spectrum.adobe.com/page/tab-bar-ios
[s32]: https://appcues.com/blog/brains-love-checklists
[s33]: https://blog.usetiful.com/2025/05/reduce-cognitive-load-onboarding-checklists.html
[s34]: https://userpilot.com/blog/progress-bar-psychology/
[s35]: https://github.com/Instrument/instrument-sans
[s36]: https://fonts.google.com/specimen/Instrument+Sans/about
[s37]: https://github.com/rsms/inter/releases
[s38]: https://en.wikipedia.org/wiki/IBM_Plex
[s39]: https://github.com/vercel/geist-font
[s40]: https://wiki.adom.inc/api/pages/adom/adom-theme/files/fonts/LICENSES.md

- s1 21st.dev, "Website not look AI generated": <https://21st.dev/blog/website-not-look-ai-generated>
- s2 DEV, "How to fix the AI-generated look in your frontend": <https://dev.to/alanwest/how-to-fix-the-ai-generated-look-in-your-frontend-1ahh>
- s3 UX Collective, "AI design isn't ugly, it's fluent": <https://uxdesign.cc/ai-design-isnt-ugly-it-s-fluent-and-that-s-the-problem-131b2f4eb78c>
- s4 Built In, "AI makes bad design look good enough": <https://builtin.com/articles/ai-design-slop-era>
- s5 UX Collective, "Purple": <https://uxdesign.cc/purple-6a6d1786f6c1>
- s6 DEV, "AI purple problem": <https://dev.to/jaainil/ai-purple-problem-make-your-ui-unmistakable-3ono>
- s7, s13 saasui.design, "SaaS UI looks AI generated": <https://www.saasui.design/blog/saas-ui-looks-ai-generated>
- s8 Vercel Community, v0 Geist default: <https://community.vercel.com/t/design-system-font-keeps-reverting-back-to-default-after-save/26348>
- s9 webdesignhot, shadcn/ui vs Lovable tokens: <https://www.webdesignhot.com/design.md/shadcn-ui/diff/lovable-dev/>
- s10 Kosta Canatselis, "Spot the slop": <https://world.hey.com/kostac/spot-the-slop-a-ui-designer-s-guide-to-fixing-ai-defaults-4c448c9c>
- s11 Anti-AI-slop ban list: <https://github.com/Laith0003/ux-skill/wiki/Anti-AI-slop-ban-list>
- s12 utsubo, "12 signals that drop trust in 2026": <https://www.utsubo.com/blog/built-with-ai-trust-signals-2026>
- s14 UX Collective, "How to de-slopify your designs": <https://uxdesign.cc/how-to-de-slopify-your-designs-4c40c57c1dc9>
- s15 Linear, "How we redesigned the Linear UI": <https://linear.app/now/how-we-redesigned-the-linear-ui>
- s16 Stripe style extraction (community): <https://www.shadcn.io/design/stripe>
- s17 925 Studios, Stripe dashboard breakdown: <https://www.925studios.co/blog/stripe-dashboard-design-breakdown>
- s18 mobiflip, Trade Republic redesign: <https://www.mobiflip.de/shortnews/verschlimmbessert-trade-republic-hat-ein-neues-design/amp/>
- s19 basic thinking, Trade Republic 2022 design: <https://www.basicthinking.de/blog/2022/02/11/trade-republic-app-2022-neues-design>
- s20 925 Studios, Mercury design breakdown: <https://www.925studios.co/blog/mercury-design-breakdown>
- s21 Dribbble, Trade Republic case study: <https://dribbble.com/shots/23291697-Case-Study-Trade-Republic>
- s22 Linear, "Behind the latest design refresh" (2026): <https://linear.app/now/behind-the-latest-design-refresh>
- s23 AdminLTE, fintech dashboard examples: <https://adminlte.io/blog/fintech-dashboard-design-examples/>
- s24 Zillow Tech, "Building the Neural Zestimate": <https://www.zillow.com/tech/building-the-neural-zestimate>
- s25 Zillow, Zestimate: <https://www.zillow.com/zestimate>
- s26 IxDF, progressive disclosure: <https://ixdf.org/literature/topics/progressive-disclosure>
- s27 Jakob Nielsen, progressive disclosure: <https://jakobnielsenphd.substack.com/p/progressive-disclosure>
- s28 NN/g, hamburger menus: <https://www.nngroup.com/articles/hamburger-menus/>
- s29 NN/g, hidden navigation methodology: <https://www.nngroup.com/articles/hidden-navigation-methodology/>
- s30 Apple HIG, tab bars: <https://developer.apple.com/design/human-interface-guidelines/tab-bars>
- s31 Adobe Spectrum, iOS tab bar: <https://spectrum.adobe.com/page/tab-bar-ios>
- s32 Appcues, "Brains love checklists": <https://appcues.com/blog/brains-love-checklists>
- s33 Usetiful, "Reduce cognitive load with onboarding checklists": <https://blog.usetiful.com/2025/05/reduce-cognitive-load-onboarding-checklists.html>
- s34 Userpilot, progress bar psychology: <https://userpilot.com/blog/progress-bar-psychology/>
- s35 Instrument Sans (OFL 1.1, tnum): <https://github.com/Instrument/instrument-sans>
- s36 Google Fonts, Instrument Sans: <https://fonts.google.com/specimen/Instrument+Sans/about>
- s37 Inter releases (4.0 adds Inter Display): <https://github.com/rsms/inter/releases>
- s38 IBM Plex (OFL): <https://en.wikipedia.org/wiki/IBM_Plex>
- s39 Geist (OFL 1.1): <https://github.com/vercel/geist-font>
- s40 Fontshare licence note: <https://wiki.adom.inc/api/pages/adom/adom-theme/files/fonts/LICENSES.md>
