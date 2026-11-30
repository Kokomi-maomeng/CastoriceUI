"""Validate and publish the small PNG used on both sides of sign-in."""
from __future__ import annotations

from base64 import b64decode, b64encode
from hashlib import sha256
from pathlib import Path
import re
import struct
from unicodedata import category
import zlib

from .security import safe_background_image

DEFAULT_PANEL_TITLE = "CastoriceUI"
MAX_ICON_BYTES = 45 * 1024  # Base64 plus JSON fits the existing 64 KiB request limit.
MIN_ICON_SIDE = 32
MAX_ICON_SIDE = 512
PNG = b"\x89PNG\r\n\x1a\n"
CHANNELS = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}
DEPTHS = {0: (1, 2, 4, 8, 16), 2: (8, 16), 3: (1, 2, 4, 8), 4: (8, 16), 6: (8, 16)}
ADAM7 = ((0, 0, 8, 8), (4, 0, 8, 8), (0, 4, 4, 8), (2, 0, 4, 4), (0, 2, 2, 4), (1, 0, 2, 2), (0, 1, 1, 2))


class InvalidPanelIcon(ValueError):
    pass


def valid_panel_title(value: object) -> bool:
    return isinstance(value, str) and 1 <= len(value) <= 40 and all(category(character) not in {"Cc", "Cs", "Zl", "Zp"} for character in value)


def panel_title(settings: object) -> str:
    value = settings.get("panelTitle") if isinstance(settings, dict) else None
    return value if valid_panel_title(value) else DEFAULT_PANEL_TITLE


def public_icon(value: object) -> dict[str, str]:
    if isinstance(value, dict) and value.get("type") in ("server", "upload"):
        revision = value.get("revision")
        if isinstance(revision, str) and re.fullmatch(r"[0-9a-f]{64}", revision):
            return {"type": value["type"], "revision": revision}
    return {"type": "none", "revision": ""}


def png_header(header: bytes) -> tuple[int, int, int, int]:
    if len(header) < 33 or header[:8] != PNG or header[8:16] != b"\x00\x00\x00\x0dIHDR":
        raise InvalidPanelIcon("invalid_panel_icon")
    width, height, depth, color, compression, filtering, interlace = struct.unpack_from(">IIBBBBB", header, 16)
    if width != height or not MIN_ICON_SIDE <= width <= MAX_ICON_SIDE:
        raise InvalidPanelIcon("panel_icon_dimensions")
    if depth not in DEPTHS.get(color, ()) or compression or filtering or interlace not in (0, 1):
        raise InvalidPanelIcon("invalid_panel_icon")
    return width, depth, color, interlace


def check_scanlines(compressed: bytes, side: int, bits: int, interlace: int) -> None:
    scanlines = []
    for x, y, dx, dy in ADAM7 if interlace else ((0, 0, 1, 1),):
        columns, rows = (side - x + dx - 1) // dx, (side - y + dy - 1) // dy
        scanlines.extend([1 + (columns * bits + 7) // 8] * rows)
    length = sum(scanlines)
    decoder = zlib.decompressobj()
    try:
        decoded = decoder.decompress(compressed, length + 1)
    except zlib.error as error:
        raise InvalidPanelIcon("invalid_panel_icon") from error
    if len(decoded) != length or not decoder.eof or decoder.unused_data:
        raise InvalidPanelIcon("invalid_panel_icon")
    offset = 0
    for size in scanlines:
        if decoded[offset] > 4:
            raise InvalidPanelIcon("invalid_panel_icon")
        offset += size


def clean_png(data: bytes) -> bytes:
    """Keep the image and transparency, dropping text, EXIF and other metadata."""
    if len(data) > MAX_ICON_BYTES:
        raise InvalidPanelIcon("panel_icon_too_large")
    side, depth, color, interlace = png_header(data)
    parts = [PNG, data[8:33]]
    if zlib.crc32(data[12:29]) != int.from_bytes(data[29:33], "big"):
        raise InvalidPanelIcon("invalid_panel_icon")
    pixels = []
    palette_size = 0
    transparency = False
    previous = b"IHDR"
    offset = 33
    while offset + 12 <= len(data):
        size, kind = struct.unpack_from(">I4s", data, offset)
        end = offset + 12 + size
        if end > len(data) or not kind.isalpha() or not kind[2:3].isupper():
            break
        if zlib.crc32(data[offset + 4:end - 4]) != int.from_bytes(data[end - 4:end], "big"):
            break
        if kind == b"IDAT" and (not pixels or previous == b"IDAT") and (color != 3 or palette_size):
            pixels.append(data[offset + 8:end - 4])
        elif kind == b"PLTE" and not pixels and not palette_size and not transparency and color in (2, 3, 6):
            palette_size, remainder = divmod(size, 3)
            if remainder or not 1 <= palette_size <= (2 ** depth if color == 3 else 256):
                break
        elif kind == b"tRNS" and not pixels and not transparency:
            if not ((color == 0 and size == 2) or (color == 2 and size == 6) or (color == 3 and 1 <= size <= palette_size)):
                break
            transparency = True
        elif kind == b"IEND" and not size and end == len(data) and pixels:
            check_scanlines(b"".join(pixels), side, depth * CHANNELS[color], interlace)
            return b"".join([*parts, data[offset:end]])
        elif kind in {b"acTL", b"fcTL", b"fdAT", b"tRNS"} or kind[:1].isupper():
            break
        if kind in {b"IDAT", b"PLTE", b"tRNS"}:
            parts.append(data[offset:end])
        previous, offset = kind, end
    raise InvalidPanelIcon("invalid_panel_icon")


def upload_icon_data(value: object) -> bytes:
    if not isinstance(value, str):
        raise InvalidPanelIcon("invalid_panel_icon")
    if len(value) > MAX_ICON_BYTES * 4 // 3:
        raise InvalidPanelIcon("panel_icon_too_large")
    try:
        return b64decode(value, validate=True)
    except ValueError as error:
        raise InvalidPanelIcon("invalid_panel_icon") from error


def upload_icon_filename(value: object) -> str:
    # Display metadata only. The original name never identifies a server file.
    if not isinstance(value, str) or not 5 <= len(value) <= 180 or not value.lower().endswith(".png"):
        return ""
    if any(character in "/\\:" or category(character) in {"Cc", "Cf", "Cs", "Zl", "Zp"} for character in value):
        return ""
    return value.strip()


def server_icon_path(directory: Path, filename: str) -> Path:
    if not filename.lower().endswith(".png"):
        raise InvalidPanelIcon("panel_icon_unavailable")
    try:
        path, mime = safe_background_image(directory, filename, MAX_ICON_BYTES, allow_symlinks=False)
        if mime == "image/png":
            return path
    except (OSError, ValueError, RuntimeError):
        pass
    raise InvalidPanelIcon("panel_icon_unavailable")


def server_icon_files(directory: Path) -> list[str]:
    result = []
    try:
        entries = sorted(directory.iterdir(), key=lambda item: item.name.casefold())
    except OSError:
        return result
    for candidate in entries:
        if candidate.is_symlink() or candidate.suffix.lower() != ".png" or len(candidate.name) > 180:
            continue
        try:
            if not candidate.is_file() or not 0 < candidate.stat().st_size <= MAX_ICON_BYTES:
                continue
            with candidate.open("rb") as image:
                png_header(image.read(33))
        except (OSError, InvalidPanelIcon):
            continue
        result.append(candidate.name)
        if len(result) == 100:
            break
    return result


def prepare_icon(payload: dict, directory: Path) -> tuple[dict[str, str], dict[str, str]]:
    source = payload.get("type")
    if source == "none":
        return public_icon(None), {}
    filename = ""
    if source == "server":
        filename = payload.get("file")
        if not isinstance(filename, str):
            raise InvalidPanelIcon("panel_icon_unavailable")
        try:
            path = server_icon_path(directory, filename)
            with path.open("rb") as image:
                data = image.read(MAX_ICON_BYTES + 1)
        except OSError as error:
            raise InvalidPanelIcon("panel_icon_unavailable") from error
    elif source == "upload":
        data = upload_icon_data(payload.get("data"))
    else:
        raise InvalidPanelIcon("invalid_panel_icon")
    clean = clean_png(data)
    revision = sha256(clean).hexdigest()
    stored = {"revision": revision, "data": b64encode(clean).decode("ascii"), "file": filename}
    if source == "upload":
        stored["uploadedFileName"] = upload_icon_filename(payload.get("fileName"))
    return {"type": source, "revision": revision}, stored
