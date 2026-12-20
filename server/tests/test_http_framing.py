from http.client import HTTPException, HTTPMessage
from io import BytesIO
from pathlib import Path
import sys
import unittest
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from castoriceui.api import ApiHandler
from castoriceui.collectors import http_json
from castoriceui.http_framing import content_length
from castoriceui.security import _public_https_get


class FramingTests(unittest.TestCase):
    def test_request_and_response_reject_conflicting_lengths_before_body(self):
        for values in (["2", "3"], ["2", "2"], ["2, 3"], ["+2"], ["-1"], ["2_0"], [""], ["3" * 100]):
            with self.subTest(values=values):
                headers = HTTPMessage()
                for value in values:
                    headers["content-length"] = value
                handler = ApiHandler.__new__(ApiHandler)
                handler.headers, handler.rfile = headers, BytesIO(b"{}")
                with self.assertRaises(ValueError):
                    handler.read_json()
                self.assertEqual(handler.rfile.tell(), 0)
                with self.assertRaises(ValueError):
                    content_length(headers, response=True)

    def test_chunked_is_supported_only_for_unambiguous_upstream_responses(self):
        headers = HTTPMessage()
        self.assertIsNone(content_length(headers, response=True))
        headers["Transfer-Encoding"] = "Chunked"
        self.assertIsNone(content_length(headers, response=True))
        with self.assertRaises(ValueError):
            content_length(headers, response=False)
        headers["Content-Length"] = "0"
        with self.assertRaises(ValueError):
            content_length(headers, response=True)
        del headers["Content-Length"]
        headers["Transfer-Encoding"] = "chunked"
        with self.assertRaises(ValueError):
            content_length(headers, response=True)

    def test_public_fetch_closes_on_ambiguous_or_truncated_responses(self):
        for lengths in (["2", "3"], ["3"]):
            with self.subTest(lengths=lengths), patch("castoriceui.security._require_public_host", return_value=["127.0.0.1"]), \
                    patch("castoriceui.security._PinnedHTTPSConnection") as pinned:
                conn = pinned.return_value
                response = conn.getresponse.return_value
                response.headers = HTTPMessage()
                for length in lengths:
                    response.headers["Content-Length"] = length
                response.read1.side_effect = [b"{}", b""]
                with self.assertRaises(HTTPException):
                    _public_https_get("https://example.org/", {}, 1024)
                if len(lengths) > 1:
                    response.read1.assert_not_called()
                conn.close.assert_called_once()

    def test_management_fetch_rejects_ambiguous_and_truncated_json(self):
        with patch("castoriceui.collectors.urllib.request.build_opener") as make:
            result = MagicMock()
            make.return_value.open.return_value.__enter__.return_value = result
            result.headers = HTTPMessage()
            result.headers["Content-Length"] = "3"
            result.read1.side_effect = [b"{}", b""]
            self.assertIsNone(http_json("http://127.0.0.1/"))
            result.headers["Content-Length"] = "2"
            with self.assertRaisesRegex(ValueError, "validation failed"):
                http_json("http://127.0.0.1/", strict=True)
            self.assertEqual(result.read1.call_count, 2)
