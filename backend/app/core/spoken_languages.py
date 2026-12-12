"""Languages a professional speaks, as ISO 639-1 codes (task #323).

Professionals store their languages as a list of codes ("de", "en", "hi");
the frontend shows the names in the reader's language. Admin input and the
directory's language filter also accept common English and German names
("German", "Deutsch") so older links and hand-typed values keep working.
"""

# The fixed list offered in the admin form, in display order.
SPOKEN_LANGUAGE_CODES: tuple[str, ...] = (
    "de",
    "en",
    "fr",
    "es",
    "it",
    "pt",
    "nl",
    "pl",
    "cs",
    "sk",
    "hu",
    "ro",
    "bg",
    "hr",
    "sr",
    "sq",
    "el",
    "ru",
    "uk",
    "tr",
    "ar",
    "he",
    "fa",
    "hi",
    "ur",
    "bn",
    "zh",
    "ja",
    "ko",
    "vi",
    "th",
    "id",
    "sv",
    "da",
    "no",
    "fi",
)

# Lower-case English and German names -> code.
LANGUAGE_NAME_TO_CODE: dict[str, str] = {
    "german": "de",
    "deutsch": "de",
    "english": "en",
    "englisch": "en",
    "french": "fr",
    "französisch": "fr",
    "spanish": "es",
    "spanisch": "es",
    "italian": "it",
    "italienisch": "it",
    "portuguese": "pt",
    "portugiesisch": "pt",
    "dutch": "nl",
    "niederländisch": "nl",
    "polish": "pl",
    "polnisch": "pl",
    "czech": "cs",
    "tschechisch": "cs",
    "slovak": "sk",
    "slowakisch": "sk",
    "hungarian": "hu",
    "ungarisch": "hu",
    "romanian": "ro",
    "rumänisch": "ro",
    "bulgarian": "bg",
    "bulgarisch": "bg",
    "croatian": "hr",
    "kroatisch": "hr",
    "serbian": "sr",
    "serbisch": "sr",
    "albanian": "sq",
    "albanisch": "sq",
    "greek": "el",
    "griechisch": "el",
    "russian": "ru",
    "russisch": "ru",
    "ukrainian": "uk",
    "ukrainisch": "uk",
    "turkish": "tr",
    "türkisch": "tr",
    "arabic": "ar",
    "arabisch": "ar",
    "hebrew": "he",
    "hebräisch": "he",
    "persian": "fa",
    "farsi": "fa",
    "persisch": "fa",
    "hindi": "hi",
    "urdu": "ur",
    "bengali": "bn",
    "bengalisch": "bn",
    "chinese": "zh",
    "chinesisch": "zh",
    "mandarin": "zh",
    "japanese": "ja",
    "japanisch": "ja",
    "korean": "ko",
    "koreanisch": "ko",
    "vietnamese": "vi",
    "vietnamesisch": "vi",
    "thai": "th",
    "thailändisch": "th",
    "indonesian": "id",
    "indonesisch": "id",
    "swedish": "sv",
    "schwedisch": "sv",
    "danish": "da",
    "dänisch": "da",
    "norwegian": "no",
    "norwegisch": "no",
    "finnish": "fi",
    "finnisch": "fi",
}


def language_code(value: str) -> str | None:
    """The code for a language code or name ("de", "German", "Deutsch")."""
    key = value.strip().lower()
    if key in SPOKEN_LANGUAGE_CODES:
        return key
    return LANGUAGE_NAME_TO_CODE.get(key)


def normalize_language_codes(values: list[str]) -> list[str]:
    """Codes for ``values``, de-duplicated in order.

    Raises:
        ValueError: if a value is neither a listed code nor a known name.
    """
    codes: list[str] = []
    for value in values:
        code = language_code(value)
        if code is None:
            raise ValueError(f"Unknown language: {value!r}")
        if code not in codes:
            codes.append(code)
    return codes
