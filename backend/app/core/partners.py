"""Affiliate partners shown in calculator results (task #314).

The frontend owns the partner list (frontend/src/common/constants/partners.ts).
These sets are the values the click log accepts, so a click row can only name
a known partner; a test keeps both lists in sync.
"""

PARTNER_IDS: frozenset[str] = frozenset(
    {"hypofriend", "interhyp", "drklein", "loanlink"}
)

PARTNER_CATEGORIES: frozenset[str] = frozenset({"mortgage", "tax", "inspection"})

PARTNER_PLACEMENTS: frozenset[str] = frozenset(
    {"calculator_result", "evaluation_result", "guide"}
)

# Matches the `calculator` values sent with partner clicks.
PARTNER_CALCULATORS: frozenset[str] = frozenset(
    {
        "affordability",
        "hidden_costs",
        "mortgage_amortisation",
        "mortgage_eligibility",
        "property_evaluation",
        "rent_vs_buy",
    }
)
