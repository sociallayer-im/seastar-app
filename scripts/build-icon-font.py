"""Build src/app/fonts/unicons-used.woff2: the Unicons line glyphs the app uses.

Unicons ships as 21 font files. Declared as one font with no unicode-range,
the browser downloads every file (~315 KB) on every page. This keeps only the
glyphs for the `uil-*` classes found in src/ and writes them into one woff2.

Run after using an icon class the app didn't use before:

    uv run --with fonttools --with brotli scripts/build-icon-font.py

`node scripts/verify-icon-font.mjs` fails when src/ uses a class that isn't in
the built font (unicons-used.json lists what is).
"""
import io
import json
import logging
import pathlib
import re

from fontTools.merge import Merger
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
FONT_DIR = SRC / "app" / "fonts" / "unicon-line"
OUT = SRC / "app" / "fonts" / "unicons-used.woff2"
MANIFEST = SRC / "app" / "fonts" / "unicons-used.json"

logging.getLogger("fontTools").setLevel(logging.ERROR)  # the Unicons files trip harmless table warnings

css = (SRC / "styles" / "font_icons.css").read_text()
codepoints = {m[0]: int(m[1], 16) for m in re.findall(r"\.(uil-[a-z0-9-]+):before\s*\{\s*content:\s*['\"]\\([0-9a-f]+)['\"]", css)}

used = set()
for path in SRC.rglob("*"):
    if path.suffix in {".ts", ".tsx", ".js", ".jsx"} and path.is_file():
        used.update(re.findall(r"uil-[a-z0-9-]+", path.read_text(errors="ignore")))
used &= set(codepoints)
wanted = {codepoints[name] for name in used}

options = Options()
options.layout_features = []
options.notdef_outline = True
options.name_IDs = ["*"]
subsets, found = [], set()
for n in range(21):
    font = TTFont(FONT_DIR / f"unicons-{n}.woff")
    here = wanted & set(font.getBestCmap())
    if not here:
        continue
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=sorted(here))
    subsetter.subset(font)
    font.flavor = None
    buf = io.BytesIO()
    font.save(buf)
    buf.seek(0)
    subsets.append(buf)
    found |= here

missing = sorted(name for name in used if codepoints[name] not in found)
if missing:
    raise SystemExit(f"no glyph in the Unicons files for: {', '.join(missing)}")

merged = Merger().merge(subsets) if len(subsets) > 1 else TTFont(subsets[0])
merged.flavor = "woff2"
merged.save(OUT)
MANIFEST.write_text(json.dumps(sorted(used), indent=1) + "\n")
print(f"{len(used)} icons, {OUT.stat().st_size} bytes -> {OUT.relative_to(ROOT)}")
