#!/usr/bin/env python3
"""Extract visible text from Confluence MIME/HTML .doc exports; stdlib only."""
from __future__ import annotations

import argparse
import re
import sys
from email import policy
from email.parser import BytesParser
from html.parser import HTMLParser
from pathlib import Path


class VisibleText(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.skipped: list[str] = []

    def handle_starttag(self, tag: str, attrs: list) -> None:
        if tag in {"head", "script", "style"}:
            self.skipped.append(tag)
        if self.skipped:
            return
        if tag in {"div", "p", "tr", "li", "br", "h1", "h2", "h3", "h4", "h5", "h6"}:
            self.parts.append("\n")
        elif tag in {"td", "th"}:
            self.parts.append(" | ")

    def handle_endtag(self, tag: str) -> None:
        if self.skipped and tag == self.skipped[-1]:
            self.skipped.pop()
        if not self.skipped and tag in {"p", "tr", "li"}:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if not self.skipped and data.strip():
            self.parts.append(re.sub(r"\s+", " ", data) + " ")

    def text(self) -> str:
        lines = (re.sub(r"[ \t]+", " ", line).strip(" |") for line in "".join(self.parts).splitlines())
        return "\n".join(line for line in lines if line) + "\n"


def extract(path: Path) -> str:
    data = path.read_bytes()
    if data.startswith((bytes.fromhex("d0cf11e0a1b11ae1"), b"PK")):
        raise ValueError("Binary Word/ZIP document: use a Word/DOCX-aware reader, not this HTML helper.")
    if path.suffix.lower() in {".md", ".txt"}:
        return data.decode("utf-8-sig")
    message = BytesParser(policy=policy.default).parsebytes(data)
    html_part = next((p for p in message.walk() if p.get_content_type() == "text/html"), None)
    if html_part is not None:
        html = html_part.get_content()
    else:
        encoding = "utf-8-sig"
        declared = re.search(br"charset\s*=\s*[\"']?([a-zA-Z0-9_-]+)", data[:4096], re.I)
        if declared:
            encoding = declared.group(1).decode("ascii")
        html = data.decode(encoding)
        if not re.search(r"<(?:html|body|div|table|p|h[1-6])(?:\s|>)", html, re.I):
            raise ValueError("No HTML document found; use an appropriate reader for this file format.")
    parser = VisibleText()
    parser.feed(html)
    parser.close()
    text = parser.text()
    if not text.strip():
        raise ValueError("Document contains no visible text.")
    return text


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("source", type=Path)
    args.add_argument("--output", type=Path, help="Optional UTF-8 extracted text file.")
    options = args.parse_args()
    try:
        result = extract(options.source)
        if options.output:
            options.output.write_text(result, encoding="utf-8")
        else:
            sys.stdout.write(result)
    except (OSError, ValueError, LookupError) as error:
        print(f"Extraction failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
