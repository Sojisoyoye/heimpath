# HeimPath copy deck

Source of truth for positioning copy (task #322, subtask 2; audit §4 row 4).
Every page, email and share image should use these lines and words. The rules
behind them are in `viral-principles-audit.md` (§1.3 legal limits, §3.2 weak
words, §3.4 CTAs). Numbers come only from
`frontend/src/common/constants/marketing.json`, which names a source for each
one.

## 1. One-liner (under 10 words)

> **Know if a German flat is worth buying.**

Use it in the footer, the auth side panel, the default OG image, email
footers, and anywhere we describe HeimPath in one line.

## 2. Headline candidates (for the #313 test)

Each headline has 10 words or fewer and a fifth-grader can read it. The landing
redesign PR picks one; #313 tests the others against it.

| # | Headline | Angle |
|---|---|---|
| H1 | Is this flat worth buying? Know before you make an offer. | Question + outcome (audit default) |
| H2 | See what a German flat will cost you each month. | Money outcome |
| H3 | Enter the price and rent. See cost, cash and red flags. | Show the product (free inputs; listing import is a pass feature) |
| H4 | Your next offer is a big decision. Check it first. | Emotion, stakes |
| H5 | Buying in Germany? Check the numbers in English first. | Expat, language |

Avoid in headlines: "wealth", "equity", "journey", "navigate", "with
confidence", "everything you need".

## 3. Outcome lines (what the buyer gets)

Use these three lines, in this order, wherever we list what HeimPath does
(features section, pricing card, paywall, AuthLayout, emails):

1. **Monthly cost and cashflow:** what the flat costs you each month, after
   rent, loan and running costs.
2. **Every purchase cost by state:** transfer tax, notary, land registry and
   agent fees for all 16 states, before you sign.
3. **Red flags before you sign:** the risks in the numbers and the listing,
   and the documents to ask the agent for.

## 4. CTA vocabulary

| Moment | Say | Don't say |
|---|---|---|
| Public primary CTA | Check a flat for free | Get Started, Start My Journey, Sign Up Free |
| Buy (BGB §312j) | Buy now – €89 for 12 months | Upgrade, Get Started Free, Subscribe |
| Unlock in a result | Unlock the full report – €89 | Upgrade to Premium |
| Next journey step | Open next step | Continue |
| New buying plan | Start a buying plan / Create my buying plan | New Journey, Start Journey |
| Calculator action | Show my total cost / Show my monthly payment | Calculate |
| Error pages | Go to the homepage | Go Home, Go Back |

Prices in copy come from `PASS_FALLBACK` / `formatPassOffer()` in
`frontend/src/common/constants/passes.ts`, never a hardcoded number.

## 5. Customer-language glossary

Write the left column. The right column is what we used to say, or the
German term to explain in brackets the first time it appears.

| Say (customer words) | Instead of / German term |
|---|---|
| Is this flat a good deal? | ROI calculator, property evaluation calculator |
| What it costs you each month | Monthly cashflow after tax |
| Cash you need up front | Equity requirement, Eigenkapital |
| What you pay on top of the price | Hidden costs, Kaufnebenkosten |
| Property transfer tax | Grunderwerbsteuer |
| Will a bank lend to me? | Mortgage eligibility checker |
| Your monthly loan payment | Annuity, Annuität |
| Fixed-rate period | Zinsbindung |
| Notary and land registry fees | Notar- und Grundbuchkosten |
| Agent's fee | Maklerprovision, broker commission |
| The listing | Exposé |
| Red flags | Risk indicators |
| Buying plan | Property journey, guided journey |
| Rental yield | Bruttomietrendite, ROI |
| Depreciation you can deduct | AfA |
| Building insurance | Wohngebäudeversicherung |
| Registered address | Anmeldung |
| Save this property | Save Evaluation |
| HeimPath Pass, €89 for 12 months | Premium, subscription, plan, tier |
| Free calculators | Free account, free plan, free tier |

## 6. Words we don't use

Weak words (audit §3.2, principle 26) are blocked in `frontend/src` by
`frontend/scripts/check-weak-words.mjs` (pre-commit and CI): best, cheapest,
confidence, easy, everything, expert, instantly, invaluable, many, most,
purpose-built, really, serious, thousands, very. Replace them with a number, a
name or a fact. Domain terms and legal text that must stay verbatim go in
`frontend/scripts/weak-words-allowlist.json` with a reason.

Claims we never make (UWG §5/§6): user counts ("thousands of buyers"), time
promises ("in 2 minutes") without a measurement, features behind an
off-by-default flag, support response times, "free account" or "no credit
card", price comparisons with competitors (founder decision 1, §5).
