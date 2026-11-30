"""Inspect static image dimensions before accepting compressed background data."""
from __future__ import annotations

from typing import BinaryIO
import zlib

MAX_BACKGROUND_SIDE = 4096
MAX_BACKGROUND_PIXELS = 12_000_000
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
JPEG_FRAME = frozenset((0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF))


def _read(stream: BinaryIO, size: int) -> bytes:
    data = stream.read(size)
    if len(data) != size:
        raise ValueError("Incomplete background image header")
    return data


def _png_dimensions(stream: BinaryIO, size: int) -> tuple[int, int]:
    header = _read(stream, 33)
    if header[8:16] != b"\0\0\0\rIHDR" or zlib.crc32(header[12:29]) != int.from_bytes(header[29:33], "big"):
        raise ValueError("Invalid PNG dimensions")
    for _ in range(256):
        prefix = _read(stream, 8)
        length, kind = int.from_bytes(prefix[:4], "big"), prefix[4:]
        end = stream.tell() + length + 4
        if end > size or kind in {b"acTL", b"fcTL", b"fdAT", b"IEND"}:
            break
        if kind == b"IDAT":
            return int.from_bytes(header[16:20], "big"), int.from_bytes(header[20:24], "big")
        stream.seek(end)
    raise ValueError("Background PNG must have a static image")


def _jpeg_dimensions(stream: BinaryIO, size: int) -> tuple[int, int]:
    stream.seek(2)
    for _ in range(256):
        prefix = _read(stream, 2)
        if prefix[0] != 0xFF:
            break
        marker = prefix[1]
        for _ in range(32):
            if marker != 0xFF:
                break
            marker = _read(stream, 1)[0]
        if marker in {0, 0xD8, 0xD9, 0xDA, 0xFF} or 0xD0 <= marker <= 0xD7:
            break
        length = int.from_bytes(_read(stream, 2), "big")
        end = stream.tell() + length - 2
        if length < 2 or end > size:
            break
        if marker in JPEG_FRAME and length >= 8:
            frame = _read(stream, 6)
            if frame[5] and length == 8 + frame[5] * 3:
                return int.from_bytes(frame[3:5], "big"), int.from_bytes(frame[1:3], "big")
            break
        stream.seek(end)
    raise ValueError("Invalid JPEG dimensions")


def _webp_dimensions(stream: BinaryIO, size: int) -> tuple[int, int]:
    header = _read(stream, 12)
    end = int.from_bytes(header[4:8], "little") + 8
    if not 12 <= end <= size:
        raise ValueError("Invalid WebP container size")
    canvas = None
    for _ in range(256):
        if stream.tell() + 8 > end:
            break
        prefix = _read(stream, 8)
        kind, length = prefix[:4], int.from_bytes(prefix[4:], "little")
        following = stream.tell() + length + length % 2
        if following > end or kind in {b"ANIM", b"ANMF"}:
            break
        if kind == b"VP8X" and length == 10 and canvas is None:
            extra = _read(stream, 10)
            if extra[0] & 2:
                break
            canvas = (1 + int.from_bytes(extra[4:7], "little"), 1 + int.from_bytes(extra[7:10], "little"))
        elif kind == b"VP8 " and length >= 10:
            frame = _read(stream, 10)
            if frame[0] & 1 or frame[3:6] != b"\x9d\x01\x2a":
                break
            dimensions = (int.from_bytes(frame[6:8], "little") & 0x3FFF, int.from_bytes(frame[8:10], "little") & 0x3FFF)
            if canvas is None or canvas == dimensions:
                return dimensions
            break
        elif kind == b"VP8L" and length >= 5:
            frame = _read(stream, 5)
            bits = int.from_bytes(frame[1:], "little")
            dimensions = (1 + (bits & 0x3FFF), 1 + ((bits >> 14) & 0x3FFF))
            if frame[0] == 0x2F and bits >> 29 == 0 and (canvas is None or canvas == dimensions):
                return dimensions
            break
        stream.seek(following)
    raise ValueError("Background WebP must have a valid static image")


def inspect_background_image(stream: BinaryIO, size: int) -> str:
    header = _read(stream, 12)
    stream.seek(0)
    if header.startswith(PNG_SIGNATURE):
        mime, dimensions = "image/png", _png_dimensions(stream, size)
    elif header.startswith(b"\xff\xd8\xff"):
        mime, dimensions = "image/jpeg", _jpeg_dimensions(stream, size)
    elif header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        mime, dimensions = "image/webp", _webp_dimensions(stream, size)
    else:
        raise ValueError("Background must be PNG, JPEG, or WebP")
    width, height = dimensions
    if not 0 < width <= MAX_BACKGROUND_SIDE or not 0 < height <= MAX_BACKGROUND_SIDE or width * height > MAX_BACKGROUND_PIXELS:
        raise ValueError("Background image dimensions exceed the limit")
    return mime
