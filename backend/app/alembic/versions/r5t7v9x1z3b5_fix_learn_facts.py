"""Correct factual errors in the seeded articles and laws

Revision ID: r5t7v9x1z3b5
Revises: p4r6t8v1x3z5
Create Date: 2026-12-11

Articles (seeded by k2g3h4i5j6k7): signing the notarial deed (§ 13 BeurkG),
notary and land registry fees, AfA for residential buildings completed from
2023, the own-use exemption from the speculation tax, the tax rate for
non-residents, the building energy duties after a purchase, KfW/BAFA funding,
Kleinanzeigen, Mietpreisbremse vs. Kappungsgrenze, the commission split,
building survey costs and the Erhaltungsrücklage.

Laws (seeded by app/seed_laws.py, which skips existing rows): §§ 433, 311b,
558, 573 and 656a-656c BGB, § 1 GrEStG and Bavaria's rate, § 17 BNotO, § 19
GBO, § 7 EStG, §§ 1 and 16 WEG and § 34c GewO. Court rulings: VIII ZR 217/14
and I ZR 113/22 are described as decided; V ZR 18/19 and V ZR 249/12 are
removed because those decisions concern other matters.

Only rows that still contain the exact old text are changed, so edited content
is left alone. The new § 656d BGB entry is added by seed_laws.
"""

import json
from datetime import datetime, timezone

import sqlalchemy as sa
from alembic import op

revision = "r5t7v9x1z3b5"
down_revision = "p4r6t8v1x3z5"
branch_labels = None
depends_on = None

# ---------------------------------------------------------------------------
# Articles
# ---------------------------------------------------------------------------

# (slug, column, old, new)
ARTICLE_REPLACEMENTS: list[tuple[str, str, str, str]] = [
    (
        "complete-guide-buying-property-germany",
        "content",
        "- eBay Kleinanzeigen (for private sales)",
        "- Kleinanzeigen (for private sales)",
    ),
    (
        "understanding-german-notary-process",
        "content",
        "5. **Signing** - Both parties sign each page",
        "5. **Signing** - Once the deed has been read aloud and approved, both parties "
        "sign it at the end, followed by the notary (§ 13 BeurkG)",
    ),
    (
        "understanding-german-notary-process",
        "content",
        "Notary fees are regulated by law (GNotKG) and typically amount to **1.5-2% of the "
        "purchase price**, covering:\n- Contract drafting and notarization\n- Land registry "
        "filings\n",
        "Notary and land registry fees are regulated by law (GNotKG). The notary typically "
        "charges roughly **1-1.5% of the purchase price** and the land registry about "
        "**0.5%**, so together they come to roughly **1.5-2%**. The notary's fee covers:\n"
        "- Contract drafting and notarization\n- Applications to the land registry\n",
    ),
    (
        "hidden-costs-buying-property-germany",
        "content",
        "Notary fees are regulated by law and typically amount to **1.5% of the purchase "
        "price**.",
        "Notary fees are regulated by law and typically amount to roughly **1-1.5% of the "
        "purchase price**.",
    ),
    (
        "hidden-costs-buying-property-germany",
        "content",
        "- **Property survey** (Gutachten): EUR 500-2,000",
        "- **Building survey** (Baugutachten): roughly EUR 500-2,000, depending on scope",
    ),
    (
        "property-tax-germany-explained",
        "content",
        "- Taxed at a flat rate or your average tax rate (minimum 14%)",
        "- Taxed at the normal income tax rates, but without the basic tax-free allowance "
        "(Grundfreibetrag), so tax starts at the 14% entry rate from the first euro "
        "(§ 50 Abs. 1 EStG)",
    ),
    (
        "property-tax-germany-explained",
        "content",
        "- **Depreciation** (AfA): 2% per year for buildings constructed after 1924, 2.5% for "
        "older buildings",
        "- **Depreciation** (AfA): 2% per year for buildings completed after 1924, 2.5% for "
        "older buildings and 3% for residential buildings completed from 2023 "
        "(§ 7 Abs. 4 EStG)",
    ),
    (
        "property-tax-germany-explained",
        "content",
        "Exception: If you lived in the property yourself for at least the last 2 years "
        "before sale, the gain is tax-free regardless of holding period.",
        "Exception: The gain is tax-free regardless of holding period if you used the "
        "property as your own home either the whole time since you bought it, or in the "
        "year of sale and the two preceding calendar years (§ 23 Abs. 1 Nr. 1 EStG). In the "
        "second case, the year before the sale must be a full year of own use; in the other "
        "two years, part of the year is enough.",
    ),
    (
        "renovation-costs-budgeting-guide",
        "content",
        "Note: Government subsidies (BAFA/KfW) can cover 20-40% of costs for "
        "energy-efficient upgrades.",
        "Note: Government subsidies (BAFA/KfW) can cover a significant share of the costs "
        "of energy-efficient upgrades. Since 2024, the grant for a new heating system such "
        "as a heat pump comes from KfW (program 458); rates and caps change, so check the "
        "current conditions before you commission the work.",
    ),
    (
        "renovation-costs-budgeting-guide",
        "content",
        "Germany has strict energy efficiency standards (GEG - Gebaeudeenergiegesetz). When "
        "renovating, you may be required to:\n\n- Insulate the roof or top floor ceiling\n"
        "- Replace windows older than 1995\n- Upgrade the heating system if it's over 30 "
        "years old",
        "Germany has energy efficiency standards for buildings (GEG - "
        "Gebaeudeenergiegesetz, reformed in 2026 as the Gebaeudemodernisierungsgesetz). "
        "After buying an older house, you may be required to:\n\n- Insulate an uninsulated, "
        "accessible top floor ceiling (or the roof above it)\n- Insulate exposed heating "
        "and hot water pipes in unheated rooms\n- Check whether the old boiler has to be "
        "replaced: earlier rules required replacing certain constant-temperature boilers "
        "(Konstanttemperaturkessel) after 30 years, with exemptions; ask an energy advisor "
        "(Energieberater) which rules apply today",
    ),
    (
        "tenant-rights-landlord-obligations",
        "content",
        "Landlords can only terminate a lease for specific reasons:",
        "Landlords need a legitimate interest to terminate a lease; the law's main "
        "examples are:",
    ),
    (
        "tenant-rights-landlord-obligations",
        "content",
        "## Rent Control (Mietpreisbremse)\n\nIn designated areas (most major cities), rent "
        "increases are limited:\n\n- **New leases**: Rent cannot exceed 10% above the local "
        "reference rent (Mietspiegel)\n- **Existing leases**: Maximum increase of 20% within "
        "3 years (15% in some cities)\n- **Exceptions**: New-build properties and extensive "
        "renovations",
        "## Rent Control (Mietpreisbremse and Kappungsgrenze)\n\nTwo separate rules limit "
        "rents:\n\n- **New leases (Mietpreisbremse, § 556d BGB)**: In designated areas (most "
        "major cities), the starting rent cannot exceed the local comparative rent (often "
        "shown in the Mietspiegel) by more than 10%. New-build flats first let after "
        "1 October 2014 and the first letting after extensive modernisation are exempt\n"
        "- **Existing leases (Kappungsgrenze, § 558 Abs. 3 BGB)**: Everywhere, rent "
        "increases up to the local comparative rent are capped at 20% within 3 years (15% "
        "in areas the state designates)",
    ),
    (
        "energy-efficiency-requirements-buildings",
        "content",
        "### Mandatory Within 2 Years of Purchase\n- **Roof/top floor insulation**: If not "
        "already meeting minimum standards\n- **Heating pipe insulation**: Exposed pipes in "
        "unheated areas\n- **Old heating replacement**: Oil/gas boilers older than 30 years "
        "must be replaced\n",
        "### Usually Due Within 2 Years of Purchase\n- **Top floor insulation**: An "
        "uninsulated, accessible top floor ceiling (or the roof above it) must be "
        "insulated\n- **Heating pipe insulation**: Exposed pipes in unheated areas\n"
        "- **Old boilers**: Earlier GEG rules required replacing certain constant-temperature "
        "boilers (Konstanttemperaturkessel) after 30 years; low-temperature and condensing "
        "boilers were exempt. The law was reformed in 2026 (Gebaeudemodernisierungsgesetz), "
        "so check with an energy advisor (Energieberater) which duties apply today\n",
    ),
    (
        "energy-efficiency-requirements-buildings",
        "content",
        "- Owners who have lived in the property since before Feb 2002",
        "- Houses with up to two flats where the owner has lived since before 1 February "
        "2002: the duties apply only to the next owner, who then has 2 years",
    ),
    (
        "energy-efficiency-requirements-buildings",
        "content",
        "### KfW Programs\n- **Energy-efficient renovation**: Up to EUR 150,000 per unit at "
        "subsidized rates\n- **Individual measures**: Up to EUR 60,000 per unit\n"
        "- **Tilgungszuschuss**: Repayment grants up to 45%\n\n### BAFA Subsidies\n"
        "- **Heat pumps**: Up to 40% of costs\n- **Building envelope**: Up to 20% of costs\n"
        "- **Heating optimization**: Up to 20% of costs\n",
        "### KfW Programs\n- **Energy-efficient renovation** (Effizienzhaus): Loans of up to "
        "EUR 150,000 per unit at subsidized rates\n- **Individual measures**: Supplementary "
        "loans for measures that receive a grant\n- **Tilgungszuschuss**: Repayment grants "
        "up to 45%\n- **New heating system**: Since 2024, the grant for a new heating "
        "system, including a heat pump, comes from KfW (program 458): a base grant plus "
        "bonuses on capped eligible costs\n\n### BAFA Subsidies\n- **Building envelope**: "
        "Grants for insulation and windows, up to 20% of costs\n- **Heating optimization**: "
        "Grants for measures such as hydraulic balancing\n\nFunding rates and caps change "
        "often (most recently in July 2026), so check the current conditions before you "
        "commission the work.\n",
    ),
    (
        "top-mistakes-foreign-buyers-germany",
        "content",
        "Invest EUR 500-1,000 in a professional survey (Baugutachten).",
        "Invest roughly EUR 500-2,000 in a professional survey (Baugutachten), depending on "
        "scope.",
    ),
    (
        "top-mistakes-foreign-buyers-germany",
        "content",
        "the maintenance reserve fund (Instandhaltungsruecklage)",
        "the maintenance reserve fund (Erhaltungsruecklage, formerly "
        "Instandhaltungsruecklage)",
    ),
    (
        "due-diligence-checklist-property-buyers",
        "content",
        "- [ ] Check the Instandhaltungsruecklage (maintenance reserve)",
        "- [ ] Check the Erhaltungsruecklage (maintenance reserve, formerly "
        "Instandhaltungsruecklage)",
    ),
    (
        "avoiding-rental-yield-traps",
        "content",
        "- Depreciation provides significant tax savings (2-2.5% of building value/year)",
        "- Depreciation provides significant tax savings (2-3% of building value/year)",
    ),
]

# (slug, old takeaway, new takeaway): whole items of the key_takeaways list
TAKEAWAY_REPLACEMENTS: list[tuple[str, str, str]] = [
    (
        "understanding-german-notary-process",
        "Notary fees are regulated by law at approximately 1.5-2% of purchase price",
        "Notary and land registry fees are regulated by law and together come to roughly "
        "1.5-2% of the purchase price",
    ),
    (
        "hidden-costs-buying-property-germany",
        "Notary fees (1.5%) and land registry (0.5%) are fixed by law",
        "Notary fees (roughly 1-1.5%) and land registry fees (about 0.5%) are set by law",
    ),
    (
        "hidden-costs-buying-property-germany",
        "Agent commission is split equally between buyer and seller since 2020",
        "Since 2020, if the agent works for both sides on an apartment or single-family "
        "home, the commission is split equally; otherwise the buyer pays at most half",
    ),
    (
        "property-tax-germany-explained",
        "Depreciation (AfA) of 2-2.5% per year is a powerful tax deduction",
        "Depreciation (AfA) of 2-3% per year is a powerful tax deduction",
    ),
    (
        "renovation-costs-budgeting-guide",
        "Government subsidies (KfW/BAFA) can cover 20-40% of energy renovation costs",
        "Government subsidies (KfW/BAFA) can cover a significant share of energy "
        "renovation costs",
    ),
    (
        "tenant-rights-landlord-obligations",
        "Rent increases are capped at 20% over 3 years in most cases",
        "Rent increases in existing leases are capped at 20% over 3 years (15% in tight "
        "markets)",
    ),
    (
        "energy-efficiency-requirements-buildings",
        "Certain energy upgrades are legally required within 2 years of purchase",
        "Certain energy upgrades can be legally required within 2 years of purchase",
    ),
    (
        "energy-efficiency-requirements-buildings",
        "Government subsidies can cover 20-45% of energy renovation costs",
        "Government grants and subsidized KfW loans can cover a significant share of "
        "energy renovation costs",
    ),
]

# ---------------------------------------------------------------------------
# Laws
# ---------------------------------------------------------------------------

OLD_656C_REAL_WORLD = (
    "A Berlin seller hires a broker at 7.14% commission (including VAT). Under § 656c, the "
    "seller must pay at least 3.57% and can only pass 3.57% to the buyer. The buyer's "
    "payment is not due until the seller proves their share has been paid."
)
OLD_656C_BUYER = (
    "You should never pay more than half the total broker commission. Request proof that "
    "the seller has paid their share before making your payment. This can save thousands "
    "of euros."
)

# (citation, column, old, new)
LAW_REPLACEMENTS: list[tuple[str, str, str, str]] = [
    # § 433 BGB: payment and passing of risk
    (
        "§ 433 BGB",
        "detailed_explanation",
        "primary obligation is to pay the purchase price, typically deposited into a notary "
        "escrow account (Notaranderkonto) until all conditions for transfer are met.\n\n"
        "The law also addresses risk allocation: once",
        "primary obligation is to pay the purchase price. Today the price is usually paid "
        "directly to the seller once the notary has confirmed that the conditions for "
        "payment are met (Fälligkeitsmitteilung); a notary escrow account "
        "(Notaranderkonto) is the exception, used only where there is a particular need "
        "for security.\n\nRisk allocation follows § 446 BGB: once",
    ),
    # § 311b BGB: cure of the formal defect
    (
        "§ 311b BGB",
        "detailed_explanation",
        "However, this defect is cured once the transfer of ownership is completed by "
        "registration in the land registry and payment of the purchase price.",
        "However, it becomes valid in its entirety once the Auflassung has been declared "
        "and the buyer has been registered in the land registry (§ 311b Abs. 1 S. 2 BGB); "
        "payment of the price is not required. The cure takes effect only from then on, "
        "not retroactively.",
    ),
    (
        "§ 311b BGB",
        "buyer_implications",
        "Budget 1.5-2% of purchase price for notary fees.",
        "Budget roughly 1.5-2% of the purchase price for notary and land registry fees "
        "together.",
    ),
    # § 1 GrEStG: financing the buying costs
    (
        "§ 1 GrEStG",
        "buyer_implications",
        "It cannot be financed through the mortgage in most cases.",
        "Banks usually expect the buying costs, including this tax, to come from your own "
        "funds; some lenders finance up to 110% of the price including buying costs, at "
        "higher interest rates.",
    ),
    # § 17 BNotO: the duty to charge the statutory fees
    (
        "§ 17 BNotO",
        "title_de",
        "Amtspflichten des Notars bei Urkundsgeschäften",
        "Gebühren",
    ),
    (
        "§ 17 BNotO",
        "one_line_summary",
        "Notary fees for property transactions are legally regulated and typically amount "
        "to 1.5-2% of the purchase price.",
        "Notary fees for property transactions are set by law; together with land registry "
        "fees they typically come to roughly 1.5-2% of the purchase price.",
    ),
    (
        "§ 17 BNotO",
        "short_summary",
        "§ 17 BNotO together with the GNotKG (Notary Costs Act) regulates the notary's "
        "duties and fee structure.",
        "§ 17 BNotO obliges notaries to charge the fees prescribed by law, which the GNotKG "
        "(Court and Notary Costs Act) sets out.",
    ),
    (
        "§ 17 BNotO",
        "detailed_explanation",
        "For a typical property purchase, total notary costs (including land registry fees) "
        "amount to approximately 1.5-2% of the purchase price. This covers:",
        "For a typical property purchase, notary and land registry fees together amount to "
        "roughly 1.5-2% of the purchase price, of which the notary typically accounts for "
        "roughly 1-1.5%. The notary's fee covers:",
    ),
    (
        "§ 17 BNotO",
        "detailed_explanation",
        "The notary's statutory duty includes advising",
        "The notary's duties when notarizing, set out in the Beurkundungsgesetz (§§ 13 and "
        "17 BeurkG), include advising",
    ),
    (
        "§ 17 BNotO",
        "real_world_example",
        "For a €400,000 property purchase, notary fees typically total around",
        "For a €400,000 property purchase, notary and land registry fees together "
        "typically total around",
    ),
    # § 19 GBO: consent principle (application principle is § 13 GBO)
    (
        "§ 19 GBO",
        "title_en",
        "Land Registry Application and Fees",
        "Land Registry Consent and Fees",
    ),
    (
        "§ 19 GBO",
        "one_line_summary",
        "Land registry registration requires a formal application and fees",
        "Land registry entries require the consent of the affected party, a formal "
        "application and fees",
    ),
    (
        "§ 19 GBO",
        "short_summary",
        "§ 19 GBO governs the application process for land registry entries. Any change to "
        "the Grundbuch requires a formal application, typically submitted by the notary, "
        "along with prescribed fees.",
        "§ 19 GBO sets out the consent principle (Bewilligungsgrundsatz): an entry in the "
        "Grundbuch is generally made only if the person whose right is affected consents "
        "to it. The application itself is required by § 13 GBO (application principle) and "
        "is typically submitted by the notary; fees are charged as prescribed by law.",
    ),
    (
        "§ 19 GBO",
        "detailed_explanation",
        "entries can only be made with the consent of the affected party.",
        "entries can only be made with the consent of the affected party. The requirement "
        "of an application follows from § 13 GBO.",
    ),
    # § 7 EStG: AfA rates
    (
        "§ 7 EStG",
        "detailed_explanation",
        "buildings completed after 1925 can be depreciated at 2% per year",
        "buildings completed after 1924 can be depreciated at 2% per year",
    ),
    (
        "§ 7 EStG",
        "detailed_explanation",
        "Since 2023, new residential buildings can be depreciated at 3% per year (approx.",
        "Residential buildings completed from 2023 onwards can be depreciated at 3% per "
        "year (§ 7 Abs. 4 EStG; approx.",
    ),
    # § 558 BGB: ways to justify a rent increase (§ 558a BGB)
    (
        "§ 558 BGB",
        "detailed_explanation",
        "The landlord must justify the increase in writing and reference the applicable "
        "Mietspiegel.",
        "The landlord must justify the increase in text form (§ 558a BGB), for example by "
        "referring to the Mietspiegel, a rent database, an expert opinion or three "
        "comparable flats; if a qualified Mietspiegel exists, its figures must be stated "
        "in the request.",
    ),
    (
        "§ 558 BGB",
        "landlord_implications",
        "Always reference the Mietspiegel when increasing rent.",
        "Justify every rent increase in one of the ways § 558a BGB allows; if a qualified "
        "Mietspiegel exists, state its figures in your request.",
    ),
    # § 573 BGB: the legitimate interests are examples
    (
        "§ 573 BGB",
        "detailed_explanation",
        "A landlord needs a 'legitimate interest' (berechtigtes Interesse), which is "
        "limited to three categories:",
        "A landlord needs a 'legitimate interest' (berechtigtes Interesse). § 573 Abs. 2 "
        'BGB names three main examples; the list is not exhaustive ("insbesondere"):',
    ),
    # §§ 1 and 16 WEG: Erhaltungsrücklage
    (
        "§ 1 WEG",
        "buyer_implications",
        "financial reserves (Instandhaltungsrücklage)",
        "financial reserves (Erhaltungsrücklage, formerly Instandhaltungsrücklage)",
    ),
    (
        "§ 16 WEG",
        "detailed_explanation",
        "maintenance and repair reserves (Instandhaltungsrücklage)",
        "maintenance and repair reserves (Erhaltungsrücklage, formerly "
        "Instandhaltungsrücklage)",
    ),
    # § 656a BGB: apartments and single-family homes only
    (
        "§ 656a BGB",
        "one_line_summary",
        "Broker agreements for residential property must be in text form (written) to be "
        "legally valid.",
        "Broker agreements for buying an apartment or a single-family home must be in text "
        "form to be legally valid.",
    ),
    (
        "§ 656a BGB",
        "short_summary",
        "broker agreements for residential property purchases must be in text form.",
        "broker agreements for the purchase of an apartment or a single-family home must "
        "be in text form.",
    ),
    (
        "§ 656a BGB",
        "detailed_explanation",
        "any broker agreement for the purchase of residential property (apartments, "
        "single-family homes, undeveloped land) must be in text form",
        "any broker agreement for the purchase of an apartment or a single-family home "
        "must be in text form",
    ),
    (
        "§ 656a BGB",
        "detailed_explanation",
        "alongside the broker commission sharing law (§ 656c BGB) to provide",
        "alongside the commission sharing rules (§§ 656c and 656d BGB, which protect buyers "
        "who are consumers) to provide",
    ),
    (
        "§ 656a BGB",
        "seller_implications",
        "The commission sharing rules under § 656c may affect",
        "The commission sharing rules under §§ 656c and 656d may affect",
    ),
    # § 656c BGB: the agent works for both sides (the old text described § 656d)
    (
        "§ 656c BGB",
        "title_de",
        "Vereinbarungen über die Teilung der Maklerprovision",
        "Lohnanspruch bei Tätigkeit für beide Parteien",
    ),
    (
        "§ 656c BGB",
        "one_line_summary",
        "When the seller engages a broker, the commission must be shared equally with the "
        "buyer (max 50/50 split).",
        "When the agent works for both buyer and seller, both must pay the same commission.",
    ),
    (
        "§ 656c BGB",
        "short_summary",
        "§ 656c BGB mandates that when a broker is engaged by the seller, any agreement "
        "requiring the buyer to pay commission is only valid if the seller pays at least an "
        "equal share. The buyer's share becomes due only after proof of the seller's "
        "payment.",
        "§ 656c BGB applies when an agent has commission agreements with both the buyer and "
        "the seller of an apartment or a single-family home: the agent can only agree the "
        "same commission with both. If the agent works for one side free of charge, the "
        "other side owes nothing either.",
    ),
    (
        "§ 656c BGB",
        "detailed_explanation",
        "Key rules: If the seller engages the broker and then passes commission costs to "
        "the buyer, the buyer cannot be charged more than the seller pays. The buyer's "
        "commission payment is only due after the seller has demonstrably paid their share. "
        "If the seller's payment obligation is waived, the buyer's obligation also becomes "
        "void.\n\nThis applies to residential property purchases (apartments and "
        "single-family homes). Commercial property transactions are not covered by this "
        "provision.",
        "Key rules: If the agent works for both sides, buyer and seller must pay the same "
        "commission. If the agent agrees to work for one side free of charge, they cannot "
        "charge the other side either, and a reduction granted to one side also benefits "
        "the other. Brokerage contracts that break these rules are void, so the agent "
        "loses the commission.\n\nWhere only the seller engaged the agent and passes part "
        "of the cost on to the buyer, § 656d BGB applies instead. Both provisions apply "
        "only when a consumer buys an apartment or a single-family home (§ 656b BGB); "
        "commercial property and multi-family buildings are not covered.",
    ),
    (
        "§ 656c BGB",
        "real_world_example",
        OLD_656C_REAL_WORLD,
        "An agent in Berlin has commission agreements with both the seller and the buyer "
        "of an apartment, for 7.14% in total (including VAT). Under § 656c, each side pays "
        "the same share: 3.57%. If the agent later agrees a lower rate with the seller, "
        "the buyer's rate drops to the same level.",
    ),
    (
        "§ 656c BGB",
        "buyer_implications",
        OLD_656C_BUYER,
        "If the agent works for both sides, you never pay more than the seller. Ask the "
        "agent to confirm that the seller's commission is the same as yours; if the shares "
        "differ, the agreements are void and no commission is owed.",
    ),
    (
        "§ 656c BGB",
        "seller_implications",
        "You must pay at least half of the broker commission. Factor this into your selling "
        "costs. You cannot contractually shift more than half to the buyer.",
        "If the agent works for both sides, you pay the same commission as the buyer. "
        "Factor this into your selling costs. A reduction the agent grants you also "
        "applies to the buyer.",
    ),
    # § 34c GewO: sanction and validity of contracts with unlicensed agents
    (
        "§ 34c GewO",
        "detailed_explanation",
        "Operating without a license is an administrative offense (Ordnungswidrigkeit) and "
        "can result in fines of up to €50,000. Clients who deal with unlicensed agents may "
        "have limited legal recourse in case of disputes.",
        "Operating without a license is an administrative offense (Ordnungswidrigkeit) that "
        "can be fined (§ 144 GewO). A brokerage contract with an unlicensed agent is "
        "generally still valid, but clients lose the safeguards that the licensing rules "
        "are meant to provide.",
    ),
    (
        "§ 34c GewO",
        "seller_implications",
        "If you engage an unlicensed agent, the broker agreement may be unenforceable, and "
        "you may lack insurance protection if something goes wrong.",
        "If you engage an unlicensed agent, the broker agreement is generally still valid, "
        "but you lose the safeguards of the licensing rules, such as the authority's checks "
        "on the agent's reliability and finances.",
    ),
]

# (state_code, old, new) on the § 1 GrEStG state variations
STATE_VARIATION_REPLACEMENTS: list[tuple[str, str, str]] = [
    (
        "BY",
        "Bavaria has the lowest transfer tax rate in Germany at 3.5%, unchanged since the "
        "federal baseline. Bavaria has never raised the rate above the federal minimum.",
        "Bavaria has the lowest transfer tax rate in Germany at 3.5%, the standard rate of "
        "the federal Grunderwerbsteuergesetz (§ 11 GrEStG), which Bavaria has never "
        "changed.",
    ),
]

# (case_number, column, old, new)
RULING_REPLACEMENTS: list[tuple[str, str, str, str]] = [
    (
        "VIII ZR 217/14",
        "title",
        "Requirements for Rent Increase Referencing Mietspiegel",
        "Berlin's Lower Cap on Rent Increases Is Lawful",
    ),
    (
        "VIII ZR 217/14",
        "summary",
        "The BGH clarified that a rent increase notice referencing the local Mietspiegel "
        "must identify the specific category and rent range applicable to the property. A "
        "mere reference to the Mietspiegel without specific classification is "
        "insufficient.",
        "The BGH upheld Berlin's regulation lowering the cap on rent increases in existing "
        "tenancies (Kappungsgrenze) from 20% to 15% within three years for the whole city. "
        "The enabling provision in § 558 Abs. 3 BGB is constitutional, and the regulation "
        "was validly issued.",
    ),
    (
        "VIII ZR 217/14",
        "significance",
        "Landlord-investors must carefully identify the correct Mietspiegel category for "
        "their property. An improperly referenced rent increase can be invalidated by the "
        "tenant.",
        "Where a state has lowered the Kappungsgrenze, landlords can raise the rent in "
        "existing tenancies by at most 15% within three years, even if the local "
        "comparative rent is higher.",
    ),
    (
        "I ZR 113/22",
        "title",
        "Commission Sharing Applies to All Residential Transactions",
        "Reservation Fees in Agents' Standard Terms Are Invalid",
    ),
    (
        "I ZR 113/22",
        "summary",
        "The BGH ruled that the commission sharing rule under § 656c applies broadly to all "
        "residential property purchases, including multi-unit residential buildings. The "
        "seller-engaged broker cannot charge the buyer a higher share than the seller pays.",
        "The BGH held that a clause in an agent's standard terms obliging a prospective "
        "buyer to pay a reservation fee that is not refunded if the purchase falls through "
        "is invalid. Such a fee amounts to a commission that does not depend on success, "
        "and the agent gives nothing of real value in return.",
    ),
    (
        "I ZR 113/22",
        "significance",
        "This ruling expanded the scope of commission sharing, providing additional cost "
        "protection for residential property buyers across all building types.",
        "Buyers who paid a non-refundable reservation fee under an agent's standard terms "
        "can generally reclaim it if the purchase does not go ahead.",
    ),
]

# (case_number, old date, new date)
RULING_DATES: list[tuple[str, datetime, datetime]] = [
    (
        "VIII ZR 217/14",
        datetime(2015, 5, 13, tzinfo=timezone.utc),
        datetime(2015, 11, 4, tzinfo=timezone.utc),
    ),
    (
        "I ZR 113/22",
        datetime(2023, 6, 8, tzinfo=timezone.utc),
        datetime(2023, 4, 20, tzinfo=timezone.utc),
    ),
]

# Rulings whose case numbers belong to decisions on other matters
# (V ZR 18/19: approval of a land transaction; V ZR 249/12: gross disproportion
# between price and value; VIII ZR 127/20 could not be found as a decision
# with this holding). Removed if unchanged, restored on downgrade.
REMOVED_RULINGS: list[dict[str, object]] = [
    {
        "law_citation": "§ 433 BGB",
        "court_name": "Bundesgerichtshof (BGH)",
        "case_number": "V ZR 18/19",
        "ruling_date": datetime(2019, 11, 15, tzinfo=timezone.utc),
        "title": "Seller's Duty to Disclose Known Defects",
        "summary": (
            "The BGH ruled that sellers must disclose all defects known to them at the time "
            "of sale, even if the purchase contract contains a general exclusion of "
            "warranty. Fraudulent concealment overrides contractual warranty exclusions."
        ),
        "significance": (
            "This ruling strengthens buyer protection by ensuring that sellers cannot hide "
            "behind boilerplate warranty exclusion clauses. Foreign buyers should always "
            "inquire specifically about known defects."
        ),
    },
    {
        "law_citation": "§ 311b BGB",
        "court_name": "Bundesgerichtshof (BGH)",
        "case_number": "V ZR 249/12",
        "ruling_date": datetime(2013, 9, 20, tzinfo=timezone.utc),
        "title": "Healing of Notarization Defects",
        "summary": (
            "The BGH confirmed that a purchase contract lacking proper notarization becomes "
            "valid once the property transfer (Auflassung) is registered in the land "
            "registry and the purchase price is paid. The defect in form is healed "
            "retroactively."
        ),
        "significance": (
            "Important for understanding that the notarization requirement, while strict, "
            "can be cured. However, relying on this healing is risky and not advisable."
        ),
    },
    {
        "law_citation": "§ 573 BGB",
        "court_name": "Bundesgerichtshof (BGH)",
        "case_number": "VIII ZR 127/20",
        "ruling_date": datetime(2021, 3, 10, tzinfo=timezone.utc),
        "title": "Eigenbedarf Must Be Genuine and Specific",
        "summary": (
            "The BGH confirmed that Eigenbedarf (personal use) claims must be genuine and specific at the "
            "time of termination. A landlord cannot claim Eigenbedarf speculatively or for a vaguely defined "
            "future need. The concrete circumstances must be stated in the termination letter."
        ),
        "significance": (
            "Investors purchasing tenanted properties should be aware that claiming Eigenbedarf is subject to "
            "strict scrutiny. Courts protect long-term tenants, especially elderly or vulnerable individuals."
        ),
    },
]


def _replace(
    table: str, key_column: str, key: str, column: str, before: str, after: str
) -> None:
    op.get_bind().execute(
        sa.text(
            f"UPDATE {table} SET {column} = replace({column}, :before, :after) "  # noqa: S608 - fixed names
            f"WHERE {key_column} = :key AND position(:before in {column}) > 0"
        ),
        {"before": before, "after": after, "key": key},
    )


def _replace_takeaways(*, reverse: bool) -> None:
    bind = op.get_bind()
    for slug, old, new in TAKEAWAY_REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        row = bind.execute(
            sa.text("SELECT key_takeaways FROM article WHERE slug = :slug"),
            {"slug": slug},
        ).first()
        if row is None or not isinstance(row[0], list) or before not in row[0]:
            continue
        takeaways = [after if item == before else item for item in row[0]]
        bind.execute(
            sa.text(
                "UPDATE article SET key_takeaways = CAST(:takeaways AS jsonb) "
                "WHERE slug = :slug"
            ),
            {"takeaways": json.dumps(takeaways), "slug": slug},
        )


def _replace_text(*, reverse: bool) -> None:
    for slug, column, old, new in ARTICLE_REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        _replace("article", "slug", slug, column, before, after)
    _replace_takeaways(reverse=reverse)
    for citation, column, old, new in LAW_REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        _replace("law", "citation", citation, column, before, after)
    for state_code, old, new in STATE_VARIATION_REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        _replace(
            "state_variation",
            "state_code",
            state_code,
            "variation_description",
            before,
            after,
        )
    for case_number, column, old, new in RULING_REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        _replace("court_ruling", "case_number", case_number, column, before, after)
    for case_number, old_date, new_date in RULING_DATES:
        before, after = (new_date, old_date) if reverse else (old_date, new_date)
        op.get_bind().execute(
            sa.text(
                "UPDATE court_ruling SET ruling_date = :after "
                "WHERE case_number = :case_number AND ruling_date = :before"
            ),
            {"before": before, "after": after, "case_number": case_number},
        )


def _remove_rulings() -> None:
    for ruling in REMOVED_RULINGS:
        op.get_bind().execute(
            sa.text(
                "DELETE FROM court_ruling WHERE case_number = :case_number "
                "AND title = :title AND summary = :summary "
                "AND law_id IN (SELECT id FROM law WHERE citation = :law_citation)"
            ),
            {
                key: ruling[key]
                for key in ("case_number", "title", "summary", "law_citation")
            },
        )


def _restore_rulings() -> None:
    for ruling in REMOVED_RULINGS:
        op.get_bind().execute(
            sa.text(
                "INSERT INTO court_ruling (id, law_id, court_name, case_number, "
                "ruling_date, title, summary, significance, created_at, updated_at) "
                "SELECT gen_random_uuid(), law.id, :court_name, "
                "CAST(:case_number AS varchar), :ruling_date, :title, :summary, "
                ":significance, now(), now() "
                "FROM law WHERE law.citation = :law_citation AND NOT EXISTS ("
                "SELECT 1 FROM court_ruling WHERE court_ruling.law_id = law.id "
                "AND court_ruling.case_number = CAST(:case_number AS varchar))"
            ),
            ruling,
        )


def upgrade() -> None:
    _replace_text(reverse=False)
    _remove_rulings()


def downgrade() -> None:
    _restore_rulings()
    _replace_text(reverse=True)
