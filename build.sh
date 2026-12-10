#!/usr/bin/env bash
#
# Build Music+ from the readable sources in src/.
#
#   ./build.sh                     -> Music+ build in ./dist
#   ./build.sh /some/dir           -> Music+ build in /some/dir
#   VARIANT=music ./build.sh ...   -> Music build (same app id, stock name/icon)
#   VARIANT=musicplus ./build.sh   -> Music+ build (name, icon, and branding)
#
# The generated app mirrors the original package:
#   * js/bind.js is concatenated from the modules listed in js/bundle-order.txt
#   * localized manifests are generated from the single manifest
#   * the availableLanguages meta tag in the HTML pages is generated from
#     the locale files under locales-obj/
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC="$ROOT/src"
DIST="${1:-$ROOT/dist}"
LANG_VERSION="${LANG_VERSION:-202503281033}"
VARIANT="${VARIANT:-musicplus}"
case "$VARIANT" in
    music)
        APP_NAME="Music"
        ;;
    musicplus)
        APP_NAME="Music+"
        ;;
    *)
        echo "error: VARIANT must be 'music' or 'musicplus'" >&2
        exit 1
        ;;
esac

if [ ! -d "$SRC" ]; then
    echo "error: source directory not found: $SRC" >&2
    exit 1
fi

echo "Building $VARIANT ($APP_NAME) from $SRC -> $DIST"
rm -rf "$DIST"
mkdir -p "$DIST/js"

# Static assets and runtime modules (lazy-loaded files included).
cp -a "$SRC/style" "$DIST/"
cp -a "$SRC/locales-obj" "$DIST/"
cp -a "$SRC/js/." "$DIST/js/"
cp -a "$SRC/sw.js" "$DIST/"

# The Music build keeps the stock icons copied above. The Music+ build uses the
# transparent Music+ source icon at all KaiOS launcher sizes.
if [ "$VARIANT" = "musicplus" ] && [ -f "$SRC/assets/musicplus-icon.png" ]; then
    python3 - "$SRC/assets/musicplus-icon.png" "$DIST/style/icons" <<'PY'
from PIL import Image
import sys

source, target = sys.argv[1:3]
image = Image.open(source).convert("RGBA")
for size in (56, 112, 560):
    image.resize((size, size), Image.Resampling.LANCZOS).save(
        f"{target}/music_{size}.png", optimize=True
    )
PY
fi

# Build metadata is not part of the app.
rm -f "$DIST/js/bundle-order.txt"

# ---------------------------------------------------------------------------
# Bundle the eager modules into js/bind.js
# ---------------------------------------------------------------------------
BUNDLE="$DIST/js/bind.js"
: > "$BUNDLE"

while IFS= read -r module || [ -n "$module" ]; do
    case "$module" in
        ''|'#'*) continue ;;
    esac
    if [ ! -f "$SRC/$module" ]; then
        echo "error: bundle module not found: $module" >&2
        exit 1
    fi
    printf '/* ===== %s ===== */\n' "$module" >> "$BUNDLE"
    cat "$SRC/$module" >> "$BUNDLE"
    printf '\n\n' >> "$BUNDLE"
done < "$SRC/js/bundle-order.txt"

# Music+ feature modules are eager bundle inputs, not separately loaded assets.
rm -rf "$DIST/js/musicplus"

if command -v node >/dev/null 2>&1; then
    node --check "$BUNDLE"
fi

# ---------------------------------------------------------------------------
# Generate HTML pages and localized web manifests
# ---------------------------------------------------------------------------
python3 - "$SRC" "$DIST" "$LANG_VERSION" "$VARIANT" "$APP_NAME" <<'PY'
import glob
import json
import os
import sys

src, dist, lang_version, variant, app_name = sys.argv[1:6]

locales = sorted(
    os.path.splitext(os.path.basename(path))[0]
    for path in glob.glob(os.path.join(src, "locales-obj", "*.json"))
)
available = ", ".join("%s:%s" % (locale, lang_version) for locale in locales)

for page in ("index.html", "open.html"):
    with open(os.path.join(src, page), encoding="utf-8") as handle:
        html = handle.read()
    html = html.replace("__AVAILABLE_LANGUAGES__", available)
    html = html.replace("<title>Music</title>", "<title>%s</title>" % app_name)
    with open(os.path.join(dist, page), "w", encoding="utf-8") as handle:
        handle.write(html)

with open(os.path.join(src, "manifest.webmanifest"), encoding="utf-8") as handle:
    base = json.load(handle)
def write_manifest(path, data):
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, separators=(",", ":"))

for locale in locales:
    data = dict(base)
    data["name"] = app_name
    data["short_name"] = app_name
    data["lang"] = locale
    data["description"] = "An openly AI-modified version of the stock music app. Ad-free, privacy-focused, with offline metadata and lyrics caching."
    features = data.get("b2g_features", {})
    data["b2g_features"] = features
    write_manifest(os.path.join(dist, "manifest.%s.webmanifest" % locale), data)
    if locale == "en-US":
        write_manifest(os.path.join(dist, "manifest.webmanifest"), data)

for path in glob.glob(os.path.join(dist, "locales-obj", "*.json")):
    with open(path, encoding="utf-8") as handle:
        entries = json.load(handle)
    additions = {
        "musicplus-lyrics": "Lyrics",
        "musicplus-download": "Download",
        "musicplus-open": "Open"
    }
    present = set()
    for entry in entries:
        if variant == "musicplus" and entry.get("$i") == "music":
            entry["$v"] = "Music+"
        elif variant == "musicplus" and entry.get("$i") == "about-dialog-content-developer":
            entry["$v"] = "Developer: Music+ contributors"
        elif variant == "musicplus" and entry.get("$i") == "about-icecast-content":
            value = entry.get("$v")
            if isinstance(value, dict) and "$o" in value:
                value["$o"] = value["$o"].replace("KaiOS Music app", "Music+")
        if entry.get("$i") in additions:
            entry["$v"] = additions[entry["$i"]]
            present.add(entry["$i"])
    for key, value in additions.items():
        if key not in present:
            entries.append({"$i": key, "$v": value})
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(entries, handle, ensure_ascii=False, separators=(",", ":"))

print("Generated %d localized manifests for %d locales" % (len(locales) + 1, len(locales)))
PY

# The stock build keeps the original "Music" display name everywhere. Source
# strings use Music+ branding, so normalize them only for the Music variant.
if [ "$VARIANT" = "music" ]; then
    python3 - "$DIST" <<'PY'
import os
import sys

dist = sys.argv[1]
for relative in ("index.html", "open.html", "js/bind.js"):
    path = os.path.join(dist, relative)
    with open(path, encoding="utf-8") as handle:
        text = handle.read()
    text = text.replace("Music+", "Music")
    with open(path, "w", encoding="utf-8") as handle:
        handle.write(text)
PY
fi

echo "Done ($VARIANT). Files: $(find "$DIST" -type f | wc -l), size: $(du -sh "$DIST" | cut -f1)"
