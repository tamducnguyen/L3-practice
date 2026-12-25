"""Preview a narrow portal Markdown migration. Only --save can create a file."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import stat
import sys

LIMIT = 4 * 1024 * 1024
TAIL = ["API", "API Fields", "Evidence Notes", "Completion"]
LEGACY = "Mock Similarity"


def transform(raw):
    lines = raw.decode("utf-8").splitlines(keepends=True)
    headings = [i for i, line in enumerate(lines) if line.strip() == "## Component Assessment"]
    if len(headings) != 1:
        raise ValueError("Expected one Component Assessment section")
    start = headings[0] + 1
    stop = next((i for i in range(start, len(lines)) if lines[i].startswith("## ")), len(lines))
    if stop == len(lines) or lines[stop].strip() != "## Business Rule Assessment":
        raise ValueError("Missing business rule boundary")
    tables = changed = rows = 0
    i = start
    while i < stop:
        if lines[i].lstrip().startswith(("~~~", chr(96)*3)):
            raise ValueError("Unsupported fenced content")
        if "|" not in lines[i]:
            i += 1
            continue
        first = i
        table = []
        while i < stop and "|" in lines[i]:
            line = lines[i]
            if not (line.startswith("|") and line.rstrip().endswith("|")) or "\\|" in line:
                raise ValueError("Unsupported table syntax")
            cells = line.split("|")
            if table and len(cells) != len(table[0]):
                raise ValueError("Inconsistent column count")
            table.append(cells)
            i += 1
        if len(table) < 3 or not all(re.fullmatch(r":?-{3,}:?", s.strip()) for s in table[1][1:-1]):
            raise ValueError("Missing separator or data rows")
        header = [s.strip() for s in table[0][1:-1]]
        if header[:2] != ["No.", "Component"] or header.count(LEGACY) > 1:
            raise ValueError("Ambiguous component header")
        suffix = TAIL + ([LEGACY] if LEGACY in header else [])
        if header[-1] == "What's Missing":
            suffix.append(header[-1])
        if header[-len(suffix):] != suffix:
            raise ValueError("Unexpected assessment columns")
        tables += 1
        if LEGACY in header:
            index = header.index(LEGACY) + 1
            for offset, cells in enumerate(table):
                lines[first + offset] = "|".join(cells[:index] + cells[index + 1:])
            changed += 1
            rows += len(table) - 2
    if not tables:
        raise ValueError("No component table")
    return "".join(lines).encode("utf-8"), tables, changed, rows


def run(story, save=None):
    if not re.fullmatch(r"US-OPP-[0-9]{3}(?:\.[0-9]+)*", story):
        raise ValueError("Invalid portal story ID")
    source = Path(story + "-current-fe.md")
    dest = Path(story + "-current-fe-review.md")
    if not stat.S_ISREG(source.lstat().st_mode):
        raise ValueError("Expected a regular source file")
    with source.open("rb") as handle:
        raw = handle.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise ValueError("Report exceeds 4 MiB")
    digest = hashlib.sha256(raw).hexdigest()
    if save is not None and save != digest:
        raise ValueError("Source digest mismatch. Preview again.")
    output, tables, changed, rows = transform(raw)
    status = "unchanged"
    if changed:
        if transform(output)[0] != output:
            raise ValueError("Output failed repeat check")
        status = "preview"
        if save is not None:
            with dest.open("xb") as handle:
                handle.write(output)
            status = "saved"
    return dict(status=status, source=source.name, destination=dest.name if changed else None,
                sha256=digest, tables=tables, changed_tables=changed, affected_rows=rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("story")
    parser.add_argument("--save", metavar="PREVIEW_SHA256")
    args = parser.parse_args()
    try:
        print(json.dumps(run(args.story, args.save)))
    except (OSError, ValueError) as error:
        print(json.dumps({"status": "refused", "reason": str(error)}))
        sys.exit(1)
