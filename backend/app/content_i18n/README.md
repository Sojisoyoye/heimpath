# Learn content translations (task #323)

The public Learn content (glossary terms, laws, articles) is written in English
and stored in the database. This folder holds its translations, one JSON
catalogue per language and content type. The API answers in the request
language (`Accept-Language`, else the signed-in user's language, else English;
see `RequestLanguage` in `app/api/deps.py`), so a German page gets German text
for every row that has an up-to-date entry, and English for the rest.

```
app/content_i18n/
  __init__.py          read-time lookup (used by the glossary, laws, articles and search routes)
  de/glossary.json     German glossary (all terms)
  de/laws.json         German laws (all laws, court rulings and state variations)
  de/articles.json     German articles (all seeded articles)
```

A missing file is the same as an empty catalogue: everything stays English.

## Catalogue format

A catalogue is a JSON object. Each key is the stable key of one row, each value
is that row's entry:

| content type | file           | key                                 |
| ------------ | -------------- | ----------------------------------- |
| glossary     | `glossary.json` | `slug` of the glossary term (e.g. `grundbuch`, `expose`) |
| laws         | `laws.json`     | `citation` of the law, exactly as stored (e.g. `§ 433 BGB`) |
| articles     | `articles.json` | `slug` of the article             |

An entry holds `source_hash` (first) and the translated values of the row's text
fields, under the model's field names. Only these fields are read; any other
field name makes `check` fail:

| content type | translatable fields |
| ------------ | ------------------- |
| glossary (`GlossaryTerm`) | `term_en`, `definition_short`, `definition_long`, `example_usage`, `deep_dive` (object `{"example": str, "risks": [str], "questions": [str]}`, same shape as English) |
| laws (`Law`) | `title_en`, `one_line_summary`, `short_summary`, `detailed_explanation`, `real_world_example`, `common_disputes`, `buyer_implications`, `seller_implications`, `landlord_implications`, `tenant_implications`; plus the child objects below |
| articles (`Article`) | `title`, `meta_description`, `excerpt`, `content` (Markdown, as in English), `key_takeaways` (list of str) |

Laws also translate their child rows, as objects keyed by the child's stable key:

```json
"court_rulings":    { "<case_number>": { "title": "…", "summary": "…", "significance": "…" } },
"state_variations": { "<state_code>":  { "state_name": "…", "variation_title": "…", "variation_value": "…", "variation_description": "…" } }
```

Rules:

- A field you leave out, or set to `null`, stays English. Leave out fields
  whose English value is `null`.
- Never translate keys, slugs, citations, case numbers, state codes, URLs,
  categories or anything a user wrote (bookmark notes, ratings).
- Keep paragraph breaks (`\n\n`) and Markdown structure as in English; the pages
  split on them.
- Keep the same facts, numbers, § references and list lengths as the English
  text; write numbers the German way (`3,5 %`, `400.000 €`, `70 m²`).
- Write natural German in the formal "Sie" register. Where English explains a
  German term ("Grundbuch (land registry)"), German just uses the term.
- Do not translate a field that is German already: `term_de` (glossary),
  `title_de` and `original_text_de` (laws) are not catalogue fields.
  For laws, `title_en` is the title shown in lists and headings, and the
  detail page shows `title_de` (the official heading of the provision) below
  it. So in German, `title_en` is a short descriptive German title that says
  what the provision is about, like the English one ("Grunderwerbsteuer",
  "Kündigung durch den Vermieter"); where the official heading already does
  that, use it as is (the page then shows it once).
- Glossary `term_en` is the English equivalent of the German term. The German
  pages do not show it, so `glossary.json` leaves it out (it stays English in
  the API and in structured data).

Example (glossary):

```json
{
  "grundbuch": {
    "source_hash": "a69496ba85d199be",
    "definition_short": "Das amtliche öffentliche Register, in dem Eigentum und Belastungen von Grundstücken eingetragen sind.",
    "definition_long": "Das Grundbuch ist …\n\nDas Grundbuch ist in drei Abteilungen gegliedert: …",
    "example_usage": "Fordern Sie vor dem Kauf immer einen aktuellen Grundbuchauszug an – …"
  }
}
```

The file is UTF-8, pretty-printed with 2 spaces, non-ASCII characters written
as is, keys in any order (the `stamp` command rewrites it in that format).

## The source hash

`source_hash` records which English text an entry was translated from. At read
time an entry is used only when its `source_hash` equals the hash of the row's
current English text; otherwise the row is shown in English. So when someone
edits the English content (admin edit, migration, new seed text), the German
page falls back to English instead of showing an outdated translation.

Definition (`source_hash` in `__init__.py`):

1. Build the English source object: every translatable field of the content
   type (the table above, all of them, whether or not the entry translates
   them) with its current English value, `null` when empty. For laws add
   `court_rulings` and `state_variations`, each an object from the child's key
   to the object of its translatable fields (empty object when there are none).
2. Serialise it as canonical JSON: keys sorted, no whitespace
   (`separators=(",", ":")`), non-ASCII kept (`ensure_ascii=False`), UTF-8.
3. `source_hash` = the first 16 hex digits of the SHA-256 of those bytes.

A law entry's hash covers its court rulings and state variations, so editing
any of them makes the whole law fall back to English until it is re-stamped.

## Workflow

All commands run from `backend/` against the database in your `.env`
(seed it with `uv run python -m app.initial_data`; articles come from the
migrations):

```bash
uv run python scripts/content_i18n.py check                    # all types, German
uv run python scripts/content_i18n.py check --type laws --strict
uv run python scripts/content_i18n.py stamp --type laws        # all entries of the type
uv run python scripts/content_i18n.py stamp --type laws --key "§ 433 BGB"
```

`check` prints, per content type, how many entries are up to date and lists
`missing` rows (no entry: shown in English), `stale` entries (hash differs:
shown in English), `unknown` entries (no row with that key) and `invalid`
fields. It exits 1 on unknown or invalid entries, and with `--strict` also on
stale ones.

`stamp` writes the current hash into entries. Use it:

- when you add new entries: write the translations, then stamp them;
- when English changed: update the translation first, have a person confirm it
  says the same as the new English, then stamp. Stamping without updating the
  translation would show the old German text again.

To translate a new content type (laws, articles):

1. Export the English rows (API or database) and write `de/<type>.json` in the
   format above, one entry per row you translate.
2. `stamp --type <type>`, then `check --type <type> --strict`.
3. Add the type to `TRANSLATED_CONTENT_TYPES` in
   `frontend/src/common/constants/translatedContent.ts`: that removes the
   "(auf Englisch)" labels for it and, if the type has German URLs, lists its
   pages in `frontend/src/common/constants/localizedPages.json`
   (for example `"/laws/*"`), so they get /de URLs, hreflang links, prerendered
   German pages and sitemap entries.
4. Add tests next to `tests/api/routes/test_content_i18n.py`.

## Search

In German, the glossary, laws and articles search endpoints (and the global
search) return the full-text matches first (English search vector, which also
contains the German terms) and then rows whose up-to-date German text contains
every word of the query, case-insensitively. Results are returned in German.
