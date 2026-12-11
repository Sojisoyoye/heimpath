"""Output language for AI-generated results (task #323).

Every Claude prompt that produces text a user reads gets one explicit
language instruction appended to its system prompt. JSON keys and enum
values stay in English so parsing and the frontend never depend on the
language; only free-text values change. German legal terms stay German in
both languages, as the English prompts already ask.
"""

from app.email_i18n import resolve_language

_INSTRUCTIONS: dict[str, str] = {
    "en": (
        "Output language: write every user-facing text value in English. "
        "Keep German legal and real-estate terms (e.g. Kaufvertrag, Grundbuch, "
        "Auflassungsvormerkung) in German where they appear. JSON keys, tool "
        "field names and enum values stay exactly as specified."
    ),
    "de": (
        "Output language: write every user-facing text value in German, "
        'addressing the reader formally with "Sie". Use the correct German '
        "legal and real-estate terms (e.g. Kaufvertrag, Grundbuch, "
        "Auflassungsvormerkung, Grunderwerbsteuer) without English glosses. "
        "Where a field below asks for English or plain-English text, write it "
        "in plain German instead; fields whose names end in _en (such as "
        "section_name_en) then hold the German wording. JSON keys, tool field names and enum values "
        '(such as "high", "medium", "low", "essential") stay exactly as '
        "specified, in English."
    ),
}


def normalize_language(language: object) -> str:
    """A supported language code; anything unknown or missing becomes "en"."""
    return resolve_language(language)


def language_instruction(language: object) -> str:
    """The system-prompt paragraph that fixes the output language."""
    return _INSTRUCTIONS[normalize_language(language)]


def with_language(system_prompt: str, language: object) -> str:
    """``system_prompt`` with the output-language instruction appended."""
    return f"{system_prompt}\n\n{language_instruction(language)}"
