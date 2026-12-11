"""Build the static Instrument Sans TTFs that the PDFs embed.

The app ships variable woff2 files. jsPDF (calculator reports) needs static
TrueType fonts, and Chromium embeds variable fonts in a PDF as Type 3 glyphs,
which many viewers render with uneven letter spacing, so the checklist PDF
uses these too. This pins the weight axis, merges the latin and latin-ext
files, adds a superscript two (m²), which Instrument Sans lacks, built from
"two", and drops the layout tables the PDFs don't use. Run after updating
the woff2 files, then commit the TTFs:
  pip install fonttools brotli
  python3 scripts/build-pdf-fonts.py
"""

import tempfile
from pathlib import Path

from fontTools.merge import Merger
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent
from fontTools.varLib.instancer import instantiateVariableFont

FONT_DIR = Path(__file__).resolve().parent.parent / "public/fonts/instrument-sans"
SUBSETS = ["latin", "latin-ext"]
# Style name: (wght, upright or italic source)
STYLES = {
    "Regular": (400, "normal"),
    "SemiBold": (600, "normal"),
    "Italic": (400, "italic"),
}
SUPERSCRIPT_SCALE = 0.62


def instance(source: str, weight: int, tmp: Path) -> Path:
    font = instantiateVariableFont(TTFont(FONT_DIR / source), {"wght": weight})
    font.flavor = None
    font.save(tmp)
    return tmp


def add_superscript_two(font: TTFont) -> None:
    """Map U+00B2 to "two", scaled down and raised to the cap height."""
    glyf = font["glyf"]
    cap_height = font["OS/2"].sCapHeight
    component = GlyphComponent()
    component.glyphName = "two"
    component.x = 0
    component.y = round(cap_height * (1 - SUPERSCRIPT_SCALE))
    component.flags = 0x4  # ROUND_XY_TO_GRID
    component.transform = [[SUPERSCRIPT_SCALE, 0], [0, SUPERSCRIPT_SCALE]]
    glyph = Glyph()
    glyph.numberOfContours = -1
    glyph.components = [component]
    glyf.glyphs["twosuperior"] = glyph
    font.setGlyphOrder([*font.getGlyphOrder(), "twosuperior"])
    advance, _ = font["hmtx"]["two"]
    font["hmtx"]["twosuperior"] = (round(advance * SUPERSCRIPT_SCALE) + 20, 0)
    for table in font["cmap"].tables:
        if table.isUnicode():
            table.cmap[0xB2] = "twosuperior"
    font["maxp"].numGlyphs = len(font.getGlyphOrder())
    # jsPDF reads glyph outlines, not components: decompose the new glyph.
    pen = DecomposingRecordingPen(font.getGlyphSet())
    font.getGlyphSet()["twosuperior"].draw(pen)
    tt_pen = TTGlyphPen(font.getGlyphSet())
    pen.replay(tt_pen)
    glyf.glyphs["twosuperior"] = tt_pen.glyph()
    glyf["twosuperior"].recalcBounds(glyf)


def build(style: str, weight: int, slant: str) -> None:
    sources = [f"instrument-sans-{subset}-wght-{slant}.woff2" for subset in SUBSETS]
    with tempfile.TemporaryDirectory() as tmp_dir:
        parts = [
            str(instance(source, weight, Path(tmp_dir) / f"{index}.ttf"))
            for index, source in enumerate(sources)
        ]
        font = Merger().merge(parts)
    add_superscript_two(font)

    options = Options()
    options.layout_features = []
    options.hinting = False
    options.name_IDs = ["*"]
    options.notdef_outline = True
    options.drop_tables += ["GSUB", "GPOS", "GDEF", "STAT", "DSIG"]
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=font.getBestCmap().keys())
    subsetter.subset(font)

    name = font["name"]
    name.setName(f"Instrument Sans {style}", 4, 3, 1, 0x409)
    name.setName(f"InstrumentSans-{style}", 6, 3, 1, 0x409)
    font["OS/2"].usWeightClass = weight
    target = FONT_DIR / f"InstrumentSans-{style}.ttf"
    # Same input, same file: keep the source's timestamps
    source_head = TTFont(FONT_DIR / sources[0])["head"]
    font["head"].created = source_head.created
    font["head"].modified = source_head.modified
    font.recalcTimestamp = False
    font.save(target)
    print(f"Wrote {target} ({target.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    for style, (weight, slant) in STYLES.items():
        build(style, weight, slant)
