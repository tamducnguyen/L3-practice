#!/usr/bin/env python3
"""Check paired current-api/current-fe report structure, JSON and local links."""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from validate_api_doc import validate as validate_document

FE_SECTIONS = (
    "Initial Code Requirement Coverage",
    "Component Assessment",
    "Business Rule Assessment",
    "Acceptance Criteria Assessment",
)
BE_GAPS = "Khoảng thiếu API so với yêu cầu frontend"
BE_PARTS = ("Component sử dụng", "Trường dữ liệu hiển thị", "Mục đích", "Tham số",
            "Request", "Response", "Logic nghiệp vụ", "Xử lý lỗi")
BE_TABLE_PARTS = {"Tham số", "Request", "Response"}
ENDPOINT = re.compile(
    r"^## Endpoint ([1-9][0-9]*): (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) (\S+)\s*$"
)


def prose_only(text: str) -> str:
    lines = []
    fence = None
    for line in text.splitlines():
        if fence is None:
            match = re.match(r"^ {0,3}(`{3,}|~{3,})", line)
            if match:
                fence = match.group(1)
            else:
                lines.append(line)
        elif re.fullmatch(
            r" {0,3}" + re.escape(fence[0]) + "{" + str(len(fence)) + r",}\s*", line
        ):
            fence = None
    return "\n".join(lines)


def sections(text: str) -> dict[str, str]:
    result = {}
    heading = None
    body = []
    for line in prose_only(text).splitlines():
        if line.startswith("## "):
            if heading is not None:
                result[heading] = "\n".join(body)
            heading, body = line[3:].strip(), []
        else:
            body.append(line)
    if heading is not None:
        result[heading] = "\n".join(body)
    return result


def table_headers(text: str) -> list[list[str]]:
    lines = text.splitlines()
    result = []
    for before, after in zip(lines, lines[1:]):
        if not before.lstrip().startswith("|"):
            continue
        cells = after.strip().strip("|").split("|")
        if cells and all(re.fullmatch(r"\s*:?-{3,}:?\s*", cell) for cell in cells):
            result.append([cell.strip().strip("`") for cell in before.strip().strip("|").split("|")])
    return result


def check_frontend(text: str) -> tuple[list[str], list[str]]:
    errors, notes = [], []
    found = sections(text)
    for name in FE_SECTIONS:
        if name not in found:
            errors.append(f"Missing frontend section: {name}")
    if "Current User Flow" in found:
        errors.append("Current User Flow must be omitted; put behavior in assessment rows.")
    for name in FE_SECTIONS[1:]:
        headers = table_headers(found.get(name, ""))
        if not headers:
            notes.append(f"{name}: no board found; manually verify source scope and explain exclusions.")
        for header in headers:
            required = {"Evidence Notes"}
            if name == "Component Assessment":
                required.update({"API", "API Fields"})
            for column in sorted(required - set(header)):
                errors.append(f"{name}: missing assessment column: {column}")
            if name == "Component Assessment":
                tail = header[-2:] if header[-1:] == ["What's Missing"] else header[-1:]
                expected = (["Completion", "What's Missing"]
                            if len(tail) == 2 else ["Completion"])
                if "Mock Similarity" in header:
                    errors.append(f"{name}: remove the Mock Similarity assessment column.")
            else:
                tail = header[-3:]
                expected = ["Belongs To", "Satisfaction", "What's Missing"]
            if tail != expected:
                errors.append(f"{name}: incorrect appended columns: {header}")
    return errors, notes


def check_backend(text: str) -> tuple[list[str], list[str]]:
    errors, notes = [], []
    found = sections(text)
    if "Luồng xử lý backend hiện tại" in found:
        errors.append("Standalone backend current flow must be omitted.")
    if BE_GAPS not in found:
        errors.append(f"Missing backend API gaps section: {BE_GAPS}")
    endpoint = None
    part = None
    seen = []
    index = 0

    def close_endpoint() -> None:
        if endpoint is not None:
            for required in BE_PARTS:
                if required not in seen:
                    errors.append(f"{endpoint}: missing subsection {required}")

    for number, line in enumerate(prose_only(text).splitlines(), 1):
        if line.startswith("## "):
            close_endpoint()
            endpoint, part, seen = None, None, []
            match = ENDPOINT.fullmatch(line)
            if match:
                index += 1
                endpoint = line[3:]
                if int(match.group(1)) != index:
                    errors.append(f"Line {number}: expected Endpoint {index}, got {match.group(1)}")
            elif line.startswith("## Endpoint"):
                errors.append(f"Line {number}: invalid Endpoint N: METHOD /path heading")
        elif line.startswith("### "):
            part = line[4:].strip()
            if endpoint is not None:
                seen.append(part)
        elif line.lstrip().startswith("|"):
            if endpoint is None or part not in BE_TABLE_PARTS:
                errors.append(
                    f"Line {number}: backend table outside an endpoint parameter/field subsection"
                )
    close_endpoint()
    if not index:
        notes.append("No endpoint sections: manually verify and explain why no current APIs could be identified.")
    return errors, notes


def validate_pair(folder: Path, us: str) -> tuple[list[str], list[str]]:
    errors, notes = [], []
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", us):
        return ["Invalid User Story identifier; use the ID, not a path."], notes
    for suffix, checker in (("current-api", check_backend), ("current-fe", check_frontend)):
        path = folder / f"{us}-{suffix}.md"
        if not path.is_file():
            errors.append(f"Missing required report: {path.name}")
            continue
        try:
            local, blocks, links = validate_document(path)
            errors.extend(f"{path.name}: {error}" for error in local)
            structural, limits = checker(path.read_text(encoding="utf-8"))
            errors.extend(f"{path.name}: {error}" for error in structural)
            notes.extend(f"{path.name}: {note}" for note in limits)
            notes.append(f"{path.name}: checked {blocks} JSON blocks and {links} local links.")
        except (OSError, UnicodeError, ValueError) as error:
            errors.append(f"{path.name}: {error}")
    return errors, notes


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("story_folder", type=Path)
    parser.add_argument("--us", help="US identifier; defaults to the story folder name.")
    args = parser.parse_args()
    errors, notes = validate_pair(args.story_folder, args.us or args.story_folder.name)
    for note in notes:
        print(f"NOTE: {note}")
    for error in errors:
        print(f"ERROR: {error}")
    if errors:
        return 1
    print("Structural checks passed. Manually reconcile language, source rows/columns, ratings and semantics.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
