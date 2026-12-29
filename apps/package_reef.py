"""Build the offline Reef game with Python's standard library."""

import argparse
import re
from base64 import b64encode
from html import escape
from pathlib import Path


APPS = Path(__file__).resolve().parent
ROOT = APPS.parent
REEF = APPS / "reef"
ASSETS = APPS / "assets"


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Expected exactly one occurrence of {old!r}")
    return text.replace(old, new)


def data_url(path, mime):
    return f"data:{mime};base64," + b64encode(path.read_bytes()).decode("ascii")


def script():
    # Keep each file's private helpers in its own scope. Only the imports
    # used by these files are supported, so changes fail at packaging time.
    drawing = "WIDTH, HEIGHT, UNIT, landing"
    controls = "create, drop, level, move, tick, transform, costs, useItem, undo, rescue, forecast"
    repair = "puzzle, aligned, shift"
    graphics = "preview, renderer"
    modules = [
        ("game", {}, f"{drawing}, {controls}"),
        ("art", {"game": drawing}, graphics),
        ("dives", {}, "dives"),
        ("repair", {}, repair),
        ("play", {"game": controls, "art": graphics, "dives": "dives", "repair": repair}, ""),
    ]
    parts = ['(function () {', '"use strict";']
    for name, imports, exports in modules:
        source = (REEF / f"{name}.js").read_text(encoding="utf-8")
        if name == "play":
            source = replace_once(
                source, 'import "../fullscreen.js";',
                (APPS / "fullscreen.js").read_text(encoding="utf-8"),
            )
        for dependency, names in imports.items():
            source = replace_once(
                source, f'import {{ {names} }} from "./{dependency}.js";',
                f"const {{ {names} }} = reef_{dependency};",
            )
        source = re.sub(r"^export (?=const |function )", "", source, flags=re.MULTILINE)
        if re.search(r"\b(import|export)\b|</script", source, re.IGNORECASE):
            raise ValueError(f"Unsupported inline script or module syntax in {name}.js")
        binding = f"const reef_{name} = " if exports else ""
        parts.extend([binding + "(function () {", source])
        if exports:
            parts.append(f"return {{ {exports} }};")
        parts.append("})();")
    return "\n".join(parts + ["})();"])


def build():
    js = script()
    html = (REEF / "index.html").read_text(encoding="utf-8")
    css = (REEF / "reef.css").read_text(encoding="utf-8")
    font = ASSETS / "font" / "fusion-pixel-12px-proportional-zh_hans.ttf.woff2"
    css = replace_once(css, f"../assets/font/{font.name}", data_url(font, "font/woff2"))
    css = replace_once(css, "ocean.png", data_url(REEF / "ocean.png", "image/png"))
    html = replace_once(html, "../assets/mark.svg", data_url(ASSETS / "mark.svg", "image/svg+xml"))
    html = replace_once(html, 'href="../../#games" aria-label="返回游戏厅"', 'href="" aria-label="返回开局画面"')
    html = replace_once(html, "<span>游戏厅</span>", "<span>重开</span>")
    html = replace_once(html, '<link rel="stylesheet" href="reef.css">', f"<style>\n{css}</style>")
    html = replace_once(html, '<script type="module" src="play.js"></script>', f"<script>\n{js}\n</script>")

    licenses = [ROOT / "LICENSE.md", ROOT / "LICENSES/Apache-2.0.txt", *sorted(font.parent.rglob("*.txt"))]
    notices = "\n\n".join(path.read_text(encoding="utf-8") for path in licenses)
    return replace_once(html, "</body>", f"<pre hidden>{escape(notices)}</pre>\n</body>")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="Output .html path outside the project")
    output = parser.parse_args().output.expanduser().resolve()
    if output.is_relative_to(ROOT) or output.suffix.lower() != ".html":
        parser.error("Choose a .html output path outside the project")
    output.write_text(build(), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
