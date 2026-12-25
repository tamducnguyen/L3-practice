#!/usr/bin/env python3
"""Validate API-document JSON bodies and local Markdown links; stdlib only."""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit


def reject_constant(value: str) -> None:
    raise ValueError(f"Not a JSON value: {value}")


def reject_duplicate_keys(pairs: list) -> dict:
    value = {}
    for key, item in pairs:
        if key in value:
            raise ValueError(f"Duplicate JSON key: {key}")
        value[key] = item
    return value


def validate(path: Path) -> tuple[list[str], int, int]:
    text = path.read_text(encoding="utf-8")
    errors: list[str] = []
    if "\ufffd" in text:
        errors.append("Replacement character found; inspect document encoding.")
    body: list[str] = []
    prose: list[str] = []
    fence = None
    language = ""
    start = 0
    blocks = 0
    for number, line in enumerate(text.splitlines(), 1):
        if fence is None:
            opening = re.match(r"^ {0,3}(`{3,}|~{3,})([^`~]*)$", line)
            if opening:
                fence, language = opening.group(1), opening.group(2).strip().lower()
                start, body = number, []
            else:
                prose.append(line)
        elif re.fullmatch(r" {0,3}" + re.escape(fence[0]) + "{" + str(len(fence)) + r",}\s*", line):
            if language == "json":
                blocks += 1
                try:
                    json.loads("\n".join(body), parse_constant=reject_constant,
                               object_pairs_hook=reject_duplicate_keys)
                except ValueError as error:
                    errors.append(f"Line {start}: invalid JSON: {error}")
            fence = None
        else:
            body.append(line)
    if fence is not None:
        errors.append(f"Line {start}: unclosed code fence.")
    links = re.findall(r"\]\((?:<([^>]+)>|([^)]*))\)", "\n".join(prose))
    checked = 0
    for angled, plain in links:
        destination = angled or plain.strip()
        parsed = urlsplit(destination)
        if parsed.scheme or parsed.netloc or not parsed.path:
            continue
        checked += 1
        target = path.parent / unquote(parsed.path)
        if not target.exists():
            errors.append(f"Missing local target: {destination}")
            continue
        if re.fullmatch(r"L[1-9][0-9]*", parsed.fragment):
            try:
                line_count = len(target.read_text(encoding="utf-8").splitlines())
                if int(parsed.fragment[1:]) > line_count:
                    errors.append(f"Line anchor exceeds file length: {destination}")
            except (OSError, UnicodeError) as error:
                errors.append(f"Cannot check line anchor {destination}: {error}")
    return errors, blocks, checked


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("document", type=Path)
    options = parser.parse_args()
    try:
        errors, blocks, links = validate(options.document)
    except (OSError, UnicodeError, ValueError) as error:
        print(f"Validation failed: {error}")
        return 1
    if errors:
        for error in errors:
            print(f"ERROR: {error}")
        return 1
    print(f"Valid UTF-8 Markdown; {blocks} JSON blocks and {links} local links checked.")
    print("API semantics and requirement compliance still require source review.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
