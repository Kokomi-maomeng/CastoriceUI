"""Consistent HTTP body framing for supported Python releases."""

from http.client import HTTPMessage
import re


def content_length(headers: HTTPMessage, *, response: bool) -> int | None:
    """Reject ambiguous framing before reading, including on older http.client."""
    lengths = headers.get_all("Content-Length", [])
    encodings = headers.get_all("Transfer-Encoding", [])
    if encodings:
        # Only http.client decodes chunked data. The panel request reader
        # accepts a fixed-length JSON body from the reverse proxy.
        if not response or lengths or len(encodings) != 1 or encodings[0].lower() != "chunked":
            raise ValueError("Invalid Transfer-Encoding")
    if not lengths:
        return None
    if len(lengths) != 1 or not re.fullmatch(r"[0-9]{1,19}", lengths[0].strip(" \t")):
        raise ValueError("Invalid Content-Length")
    return int(lengths[0])
