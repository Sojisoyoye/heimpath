"""Branded 1200x630 card layout for Open Graph share images.

Pure rendering with Pillow and no app settings, so the static-image script
(``scripts/generate_og_images.py``) can use it without a database or ``.env``.
Shared-calculation cards are built in ``app.services.og_image_service``.

Fonts: Inter Regular and Bold (SIL Open Font License 1.1, see
``app/assets/fonts/OFL.txt``), subset to Latin-1 plus the euro, minus and
dash signs.
"""

import math
from dataclasses import dataclass, field
from functools import lru_cache
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OG_WIDTH = 1200
OG_HEIGHT = 630

_FONT_DIR = Path(__file__).resolve().parent.parent / "assets" / "fonts"
_FONT_REGULAR = _FONT_DIR / "Inter-Regular.otf"
_FONT_BOLD = _FONT_DIR / "Inter-Bold.otf"

# Brand palette: black, white, greys and the teal of --primary only.
_WHITE = (255, 255, 255)
_BLACK = (17, 17, 17)
_GREY = (99, 99, 99)
_GREY_LIGHT = (229, 229, 229)
_TEAL = (0, 148, 133)

_MARGIN = 80
_CONTENT_WIDTH = OG_WIDTH - 2 * _MARGIN
_HEADLINE_SIZES = (76, 68, 60, 54)
_PALETTE_COLOURS = 64
_RENDER_CACHE_SIZE = 256

MINUS = "\u2212"  # typographic minus, so a negative value is not only a colour


@dataclass(frozen=True)
class OgCard:
    """Content of one share image. Frozen so rendered PNGs can be cached."""

    kicker: str
    headline: str
    subline: str | None = None
    figures: tuple[tuple[str, str], ...] = field(default_factory=tuple)
    footer: str = "heimpath.com"


# ---------------------------------------------------------------------------
# Formatting (same conventions as the frontend: de-DE numbers, "€" suffix)
# ---------------------------------------------------------------------------


def round_half_up(value: float) -> int:
    """Round like JavaScript's Math.round (0.5 up, -0.5 to 0), not banker's."""
    return math.floor(value + 0.5)


def format_eur(amount: float) -> str:
    """Whole euros with German digit grouping, e.g. 300000 -> '300.000 €'."""
    return f"{abs(round_half_up(amount)):,}".replace(",", ".") + " €"


def format_signed_eur(amount: float) -> str:
    """Signed whole euros: '+85 €', '−240 €' (sign carries the meaning)."""
    rounded = round_half_up(amount)
    sign = "+" if rounded > 0 else MINUS if rounded < 0 else ""
    return f"{sign}{format_eur(rounded)}"


def format_pct_from_decimal(value: float) -> str:
    """0.048 -> '4.80 %' (matches formatPctFromDecimal in the frontend)."""
    return f"{value * 100:.2f} %"


# ---------------------------------------------------------------------------
# Rendering
# ---------------------------------------------------------------------------


@lru_cache(maxsize=16)
def _font(bold: bool, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(_FONT_BOLD if bold else _FONT_REGULAR), size)


def _wrap(text: str, font: ImageFont.FreeTypeFont, width: int) -> list[str]:
    """Greedy word wrap to ``width`` pixels."""
    lines: list[str] = []
    current = ""
    for word in text.split():
        candidate = f"{current} {word}".strip()
        if current and font.getlength(candidate) > width:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    return lines


def _truncate(line: str, font: ImageFont.FreeTypeFont, width: int) -> str:
    """Cut a line that is wider than ``width`` and end it with an ellipsis."""
    if font.getlength(line) <= width:
        return line
    while line and font.getlength(f"{line}…") > width:
        line = line[:-1]
    return f"{line.rstrip(' .,;:')}…"


def _fit_headline(
    text: str, max_lines: int
) -> tuple[ImageFont.FreeTypeFont, list[str]]:
    """Largest headline size that fits in ``max_lines`` lines.

    Falls back to the smallest size, cutting extra lines and any single word
    wider than the card (e.g. a long German compound) with an ellipsis.
    """
    for size in _HEADLINE_SIZES:
        font = _font(True, size)
        lines = _wrap(text, font, _CONTENT_WIDTH)
        fits = all(font.getlength(line) <= _CONTENT_WIDTH for line in lines)
        if len(lines) <= max_lines and fits:
            return font, lines
    font = _font(True, _HEADLINE_SIZES[-1])
    wrapped = _wrap(text, font, _CONTENT_WIDTH)
    lines = wrapped[:max_lines]
    if len(wrapped) > max_lines:
        lines[-1] = f"{lines[-1].rstrip(' .,;:')}…"
    return font, [_truncate(line, font, _CONTENT_WIDTH) for line in lines]


def _draw_brand(draw: ImageDraw.ImageDraw) -> None:
    """Teal house mark and the 'HeimPath' wordmark, top left."""
    x, y, size = _MARGIN, 64, 64
    draw.rounded_rectangle((x, y, x + size, y + size), radius=14, fill=_TEAL)
    # house: roof triangle, body and a door cut-out
    draw.polygon(
        [(x + 14, y + 32), (x + 32, y + 15), (x + 50, y + 32)],
        fill=_WHITE,
    )
    draw.rectangle((x + 19, y + 31, x + 45, y + 49), fill=_WHITE)
    draw.rectangle((x + 28, y + 38, x + 36, y + 49), fill=_TEAL)
    font = _font(True, 44)
    text_x = x + size + 18
    text_y = y + size // 2
    draw.text((text_x, text_y), "Heim", font=font, fill=_BLACK, anchor="lm")
    draw.text(
        (text_x + font.getlength("Heim"), text_y),
        "Path",
        font=font,
        fill=_TEAL,
        anchor="lm",
    )


def _draw_figures(
    draw: ImageDraw.ImageDraw, figures: tuple[tuple[str, str], ...], top: int
) -> None:
    """Up to three label/value tiles in one row."""
    gap = 24
    count = len(figures)
    tile_width = (_CONTENT_WIDTH - gap * (count - 1)) // count
    label_font = _font(False, 28)
    for index, (label, value) in enumerate(figures):
        left = _MARGIN + index * (tile_width + gap)
        draw.rounded_rectangle(
            (left, top, left + tile_width, top + 128),
            radius=16,
            outline=_GREY_LIGHT,
            width=3,
        )
        draw.text((left + 24, top + 22), label, font=label_font, fill=_GREY)
        value_font = _font(True, 44)
        if value_font.getlength(value) > tile_width - 48:
            value_font = _font(True, 34)
        draw.text((left + 24, top + 66), value, font=value_font, fill=_BLACK)


def _to_png(image: Image.Image) -> bytes:
    """Palette PNG: flat brand colours compress to a few tens of KB."""
    palette = image.quantize(colors=_PALETTE_COLOURS, method=Image.Quantize.MEDIANCUT)
    buffer = BytesIO()
    palette.save(buffer, format="PNG", optimize=True)
    return buffer.getvalue()


@lru_cache(maxsize=_RENDER_CACHE_SIZE)
def render_card(card: OgCard) -> bytes:
    """Render a card to a 1200x630 PNG.

    Cached by card content (which holds no share id), so repeated crawler
    fetches of the same figures do not re-render. The share lookup still runs
    on every request, so a revoked link stops serving at once.
    """
    image = Image.new("RGB", (OG_WIDTH, OG_HEIGHT), _WHITE)
    draw = ImageDraw.Draw(image)
    _draw_brand(draw)

    draw.text((_MARGIN, 172), card.kicker, font=_font(True, 34), fill=_TEAL)

    # With a row of figures below, the headline gets two lines; without, three
    font, lines = _fit_headline(card.headline, 2 if card.figures else 3)
    line_height = round(font.size * 1.18)
    top = 226
    for line in lines:
        draw.text((_MARGIN, top), line, font=font, fill=_BLACK)
        top += line_height

    if card.subline and not card.figures:
        sub_font = _font(False, 36)
        for line in _wrap(card.subline, sub_font, _CONTENT_WIDTH)[:2]:
            if top + 60 > OG_HEIGHT - 110:  # keep clear of the footer line
                break
            draw.text((_MARGIN, top + 14), line, font=sub_font, fill=_GREY)
            top += 46

    if card.figures:
        _draw_figures(draw, card.figures, OG_HEIGHT - 128 - 72)
    else:
        draw.text(
            (_MARGIN, OG_HEIGHT - 72),
            card.footer,
            font=_font(False, 30),
            fill=_GREY,
            anchor="ls",
        )

    draw.rectangle((0, OG_HEIGHT - 14, OG_WIDTH, OG_HEIGHT), fill=_TEAL)
    return _to_png(image)
