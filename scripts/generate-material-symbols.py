"""Generate the panel's inline Material Symbols from a rounded SVG package tarball."""

import json
from pathlib import Path
import re
import sys
import tarfile
from xml.etree import ElementTree


ROOT = Path(__file__).resolve().parents[1]
PREFIX = "package/rounded/"
SYMBOL_LITERAL = re.compile(r"""(["'\x60])([a-z0-9_]+)\1""")
VIEWBOX = "0 -960 960 960"
ALIASES = {"expand_more": "keyboard_arrow_down"}


def source_literals() -> set[str]:
    literals = {"help"}
    for folder in ("app", "components", "lib"):
        for source in (ROOT / folder).rglob("*.ts*"):
            if source.suffix not in {".ts", ".tsx"} or source.name == "material-symbols.ts":
                continue
            literals.update(name for _, name in SYMBOL_LITERAL.findall(source.read_text(encoding="utf-8")))
    return literals


def glyph_path(package: tarfile.TarFile, name: str) -> str:
    with package.extractfile(f"{PREFIX}{name}.svg") as source:
        svg = ElementTree.fromstring(source.read())
    if (svg.get("viewBox") != VIEWBOX or len(svg) != 1 or
            not svg[0].tag.endswith("}path") or set(svg[0].attrib) != {"d"}):
        raise ValueError(f"Unexpected SVG structure for {name}")
    return svg[0].attrib["d"]


def generate(archive: Path) -> None:
    with tarfile.open(archive, "r:gz") as package:
        with package.extractfile("package/package.json") as metadata:
            manifest = json.load(metadata)
        if manifest["name"] != "@material-symbols/svg-400" or manifest["license"] != "Apache-2.0":
            raise ValueError("Expected the Apache-licensed Material Symbols SVG package")
        names = {Path(name).stem for name in package.getnames()
                 if name.startswith(PREFIX) and name.endswith(".svg")}
        collection = {}
        for name in sorted(source_literals() & (names | set(ALIASES))):
            canonical = ALIASES.get(name, name)
            outline = glyph_path(package, canonical)
            filled = glyph_path(package, f"{canonical}-fill") if f"{canonical}-fill" in names else outline
            collection[name] = [outline] if outline == filled else [outline, filled]
        with package.extractfile("package/LICENSE") as license_file:
            license_text = license_file.read().decode("utf-8").replace("\r\n", "\n")

    generated = "\n".join([
        f"// Material Symbols Rounded from {manifest['name']} {manifest['version']}.",
        "// Licensed under Apache-2.0. See public/licenses/material-symbols.txt.",
        "// Regenerate with scripts/generate-material-symbols.py.",
        "export const materialSymbols: Readonly<Record<string, readonly [outline: string, filled?: string]>> = {",
        *(f"  {json.dumps(name)}: {json.dumps(paths)}," for name, paths in collection.items()),
        "};",
        "",
    ])
    (ROOT / "lib/material-symbols.ts").write_text(generated, encoding="utf-8", newline="\n")
    notice = ROOT / "public/licenses/material-symbols.txt"
    notice.parent.mkdir(parents=True, exist_ok=True)
    attribution = "Material Symbols by Google\nSource https://github.com/google/material-design-icons\n\n"
    notice.write_text(attribution + license_text, encoding="utf-8", newline="\n")
    print(f"Generated {len(collection)} rounded icons")


if __name__ == "__main__":
    generate(Path(sys.argv[1]))
