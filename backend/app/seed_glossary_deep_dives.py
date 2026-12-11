"""Deep-dive content for key glossary terms (#319).

Keyed by glossary slug. Each entry has a worked example, the main risks for a
buyer and the questions to ask the seller, the property manager (Verwalter)
or the bank. seed_glossary writes these onto existing terms whose deep_dive
is still empty, so new content reaches databases on the next deploy.
"""

DEEP_DIVES: dict[str, dict] = {
    "erbbaurecht": {
        "example": (
            "A 70 m² apartment is listed at €280,000, about 25% below similar apartments nearby. "
            "It sits on Erbbaurecht land owned by a church foundation, with 52 years left "
            "and a ground rent (Erbbauzins) of €190 a month that is linked to inflation. "
            "Over ten years the ground rent alone costs almost €23,000, and the shrinking "
            "remaining term will make the apartment harder to sell and finance later."
        ),
        "risks": [
            "The ground rent is usually index-linked and can rise with inflation.",
            "Banks lend less, or not at all, when the remaining term is short (often under 30 to 40 years beyond the loan term).",
            "Selling, letting or mortgaging the apartment often needs the landowner's consent.",
            "If you seriously breach the contract, for example by not paying the ground rent for two years, the landowner can reclaim the property early (Heimfall).",
            "At the end of the term the building passes to the landowner, who pays compensation as set in the contract, which may be well below market value.",
        ],
        "questions": [
            "How many years are left on the Erbbaurecht, and can it be extended?",
            "What is the current ground rent, and how and when is it adjusted?",
            "Who owns the land: the city, a church, a foundation or a private person?",
            "What needs the landowner's consent (sale, letting, mortgage, renovation)?",
            "What compensation is due for the building when the term ends?",
            "Would the landowner sell the land to the owners?",
        ],
    },
    "sonderumlage": {
        "example": (
            "The owners' meeting decides to replace the roof for €240,000. The maintenance "
            "reserve holds €90,000, so the remaining €150,000 is raised as a special levy. "
            "Your apartment has 85/1,000 co-ownership shares, so your share is €12,750, payable "
            "within three months."
        ),
        "risks": [
            "A levy decided before you buy can fall due after the purchase, and the owner at the due date usually pays it.",
            "A small maintenance reserve makes large levies more likely.",
            "Older buildings often face roof, façade, window or heating work, and replacing an old heating system is one of the larger costs.",
            "Since the 2020 reform of the condominium law (WEG), most maintenance decisions need only a simple majority, so you can be outvoted.",
        ],
        "questions": [
            "Can I see the minutes of the last three owners' meetings and the resolution log (Beschluss-Sammlung)?",
            "How large is the maintenance reserve, in total and per square metre?",
            "Are any special levies already decided but not yet due?",
            "What major works are planned or under discussion (roof, façade, heating, lifts, windows)?",
            "Does the purchase contract say who pays levies decided before the handover?",
        ],
    },
    "eigenbedarf": {
        "example": (
            "You buy a tenanted apartment to live in. The tenant moved in eight years ago, so the "
            "notice period is nine months. The building was split into condominiums after the "
            "tenant moved in, and the city has extended the conversion lock period, so you "
            "cannot give notice for own use for up to ten years after the first sale."
        ),
        "risks": [
            "You need a genuine, specific reason to give notice for own use; vague plans are not enough.",
            "Notice periods are three, six or nine months depending on how long the tenancy has run.",
            "If the apartment was converted into a condominium after the tenant moved in, a lock period of at least three years applies, extended to up to ten years in many large cities including Berlin.",
            "The tenant can object on hardship grounds (age, illness, long residence), which can delay or block the move.",
            "Claiming own use and then not moving in can make you liable for damages.",
        ],
        "questions": [
            "When did the current tenancy start, and what is the rent?",
            "When was the building divided into condominiums, and when was the apartment first sold?",
            "Is the tenant elderly, ill or otherwise likely to claim hardship?",
            "Has the seller already given notice, and has the tenant responded?",
            "Does a local regulation extend the conversion lock period here?",
        ],
    },
    "vorfaelligkeitsentschaedigung": {
        "example": (
            "You took a €300,000 loan fixed at 3.8% for 15 years. After six years you are "
            "relocated abroad and sell the apartment. Market rates have fallen, so the bank loses "
            "interest it expected to earn and charges a prepayment penalty that can easily "
            "reach five figures."
        ),
        "risks": [
            "Selling during the fixed-rate period usually triggers the penalty, which matters if you may leave Germany.",
            "The penalty is higher when market rates have fallen since you signed.",
            "Ten years after the loan was fully paid out you can repay with six months' notice without a penalty, even if the fixed period is longer.",
        ],
        "questions": [
            "How much can I repay each year without a penalty (Sondertilgung), for example 5% of the loan?",
            "Can the loan move to a new property if I sell and buy again (Objekttausch)?",
            "Can a buyer take over the loan?",
            "How would the penalty be calculated, and can I see an example?",
            "Is a shorter fixed-rate period worth it given how long I expect to stay?",
        ],
    },
    "hausgeld": {
        "example": (
            "A 75 m² apartment has a Hausgeld of €330 a month. About €210 covers running costs such "
            "as cleaning, building insurance, water and caretaking, which you can pass on to a "
            "tenant. The other €120 covers the property manager's fee and the maintenance "
            "reserve, which you pay yourself."
        ),
        "risks": [
            "Only part of the Hausgeld can be passed on to tenants; the manager's fee, reserve contributions and repairs stay with you.",
            "The annual statement (Jahresabrechnung) can lead to back payments if costs were higher than planned.",
            "Rising energy and insurance costs push Hausgeld up.",
            "Unpaid Hausgeld by other owners weakens the association's finances.",
        ],
        "questions": [
            "What is the current monthly Hausgeld, and how much of it is passed on to tenants?",
            "Can I see the current budget (Wirtschaftsplan) and the last two or three annual statements?",
            "How much is paid into the maintenance reserve each month?",
            "Does the seller owe any Hausgeld? Ask the property manager for written confirmation.",
            "Has the Hausgeld risen recently, and are increases planned?",
        ],
    },
    "teilungserklaerung": {
        "example": (
            "A ground-floor apartment is advertised with a private garden. The declaration of "
            "division shows the garden as common property with no exclusive-use right for the "
            "apartment, so the other owners are entitled to use it and could vote to change how it "
            "is used."
        ),
        "risks": [
            "Parts you assume are yours (garden, parking space, attic, cellar) may be common property without an exclusive-use right (Sondernutzungsrecht).",
            "The co-ownership share (MEA) sets your share of costs and often your voting weight.",
            "The community rules (Gemeinschaftsordnung) can restrict commercial use, short-term rentals, pets or renovations.",
            "Windows, balconies and the building structure are usually common property, so changes need the owners' approval.",
        ],
        "questions": [
            "Can I see the declaration of division, the community rules and all amendments?",
            "What is my unit's co-ownership share (MEA)?",
            "Which exclusive-use rights belong to the apartment (garden, parking, cellar)?",
            "Are there restrictions on letting, short-term rentals or using the apartment as an office?",
            "Does the apartment as it exists today match the plans in the declaration?",
        ],
    },
}
