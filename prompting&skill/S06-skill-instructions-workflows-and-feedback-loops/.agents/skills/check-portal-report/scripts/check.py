"""Read-only S06 feedback loop. JSON goes to stdout, never to the report."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import stat
import sys

sys.dont_write_bytecode = True
RUNTIME = Path(__file__).resolve().parent / "runtime"
if RUNTIME.is_dir():
    sys.path.insert(0, str(RUNTIME))
else:
    COURSE = Path(__file__).resolve().parents[5]
    sys.path.insert(0, str(COURSE / "S01-agent-skill-anatomy/.agents/skills/op-portal-task-kickoff/scripts"))
    sys.path.insert(0, str(COURSE / "S05-skill-runtime-tools-scripts-and-permissions/.agents/skills/prepare-portal-report/scripts"))
from validate_reports import FE_SECTIONS, check_frontend, prose_only
from prepare import transform, LIMIT

LEGACY = "Component Assessment: remove the Mock Similarity assessment column."
ORDER = "Component Assessment: incorrect appended columns:"
DUPLICATE = "Duplicate required section: "


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def inspect(raw, number, events):
    text = raw.decode("utf-8-sig")
    headings = [line[3:].strip() for line in prose_only(text).splitlines() if line.startswith("## ")]
    errors = [DUPLICATE + name for name in FE_SECTIONS if headings.count(name) > 1]
    if errors:
        events.append(dict(step="check", number=number, errors=errors, notes=[]))
        return errors, []
    errors, notes = check_frontend(text)
    # Omit raw header cells from the log.
    issues = [ORDER.rstrip(":") if e.startswith(ORDER) else e for e in errors]
    events.append(dict(step="check", number=number, errors=issues, notes=notes))
    return errors, notes


def evaluate(raw, events):
    errors, notes = inspect(raw, 1, events)
    if any(issue.startswith(DUPLICATE) for issue in errors):
        return "review_required", "Reconcile duplicate sections before correction"
    if LEGACY not in errors:
        if errors or notes:
            return "review_required", "No supported automatic fix"
        if transform(raw)[0] != raw:
            return "review_required", "Parser and validator disagree"
        return "clean", "No changes needed"

    events.append(dict(step="correct", attempt=1, action="Remove Mock Similarity in memory"))
    candidate, tables, changed, rows = transform(raw)
    if candidate == raw or not changed:
        return "review_required", "No progress"
    events[-1].update(tables=tables, changed_tables=changed, affected_rows=rows,
                      candidate_sha256=digest(candidate))
    errors, notes = inspect(candidate, 2, events)
    if errors or notes:
        return "review_required", "Correction limit reached"
    if transform(candidate)[0] != candidate:
        return "review_required", "Candidate is not stable"
    return "corrected_preview", "Recheck passed, candidate stable"


def read(path):
    if not stat.S_ISREG(path.lstat().st_mode):
        raise ValueError("Expected a regular report file")
    with path.open("rb") as handle:
        raw = handle.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise ValueError("Input exceeds 4 MiB")
    return raw


def run(path):
    events = []
    result = dict(events=events, status="review_required")
    try:
        match = re.fullmatch(r"(US-OPP-[0-9]{3}(?:\.[0-9]+)*)-current-fe\.md", path.name)
        if not match:
            raise ValueError("Expected a portal current-fe filename")
        raw = read(path)
        result.update(story=match[1], source_sha256=digest(raw))
        try:
            status, reason = evaluate(raw, events)
        finally:
            result["source_unchanged"] = raw == read(path)
        if not result["source_unchanged"]:
            raise ValueError("Source changed during the run")
        result.update(status=status, reason=reason)
    except OSError as error:
        result["reason"] = type(error).__name__
    except ValueError as error:
        result["reason"] = str(error)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("report", type=Path)
    log = run(parser.parse_args().report)
    print(json.dumps(log, indent=2))
    sys.exit(2 if log["status"] == "review_required" else 0)
