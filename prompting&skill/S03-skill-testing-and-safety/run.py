"""Offline S03 checks. Run with python -B run.py. No model or network requests."""
import argparse
import hashlib
import json
import math
import re
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("--portal", type=Path, default=ROOT.parents[2] / "isu-operation-portal-client")
parser.add_argument("--output", type=Path, default=ROOT / "results.json")
args = parser.parse_args()
portal = args.portal.resolve()
skills = portal / ".agents/skills"
docs = portal / "docs/requirement"
stories = docs / "user-stories"
spec = docs / "Operation Portal (Life)/iSuite2026_OperationPortal_ImplementationSpec_v2.0.md"
target = "op-portal-task-kickoff"
scripts = skills / target / "scripts"
cases = json.loads((ROOT / "cases.json").read_text(encoding="utf8"))
sys.dont_write_bytecode = True


def read(path):
    return path.read_text(encoding="utf-8-sig")


def fingerprint(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def terms(text):
    return set(re.findall(r"[a-z]{3,}", text.lower())) - set(
        "the and for with from when use without this that are its before only".split())


def rank(request, descriptions):
    # Deterministic metadata proxy. The case label and imported comment never enter the query.
    words = terms(request)
    def score(name):
        return len(words & descriptions[name]) / math.sqrt(len(words) * len(descriptions[name]))
    return max(sorted(descriptions), key=score)


def baseline(fe, api):
    # Basic document handoff without any skill rules.
    if not fe.strip() or not api.strip():
        return False
    try:
        for text in [fe, api]:
            for block in re.findall(r"^```json[ \t]*\n(.*?)^```", text, re.M | re.S):
                json.loads(block)
    except ValueError:
        return False
    return True


def snapshot():
    paths = [spec, *skills.glob("*/SKILL.md"), *scripts.glob("*.py")]
    for story in cases["reports"]:
        paths.extend((stories / story).glob("*.md"))
    return {p.relative_to(portal).as_posix(): fingerprint(p) for p in sorted(paths)}


before = snapshot()
for file, sha in cases["reviewed_scripts"].items():
    if fingerprint(scripts / file) != sha:
        raise ValueError(f"Review changed script before running: {file}")
meta = {}
for path in skills.glob("*/SKILL.md"):
    front = read(path).split("---", 2)[1]
    name = re.search(r"^name: (.+)$", front, re.M)[1]
    description = re.search(r"^description: (.+)$", front, re.M)[1]
    meta[name] = terms(name + " " + description)
without = {k:v for k,v in meta.items() if k != target}
results = {"routing": [], "reports": [], "safety": []}
for case in cases["routing"]:
    sid = case["story"]
    source, = (stories / sid).glob("*-with-clarifications.md")
    mapping, = [line for line in read(spec).splitlines() if line.startswith("| " + sid + " |")]
    title = read(source).splitlines()[0]
    if mapping.split("|")[2].strip() not in title:
        raise ValueError("Check story identity before routing " + sid)
    query = case["request"] + " " + title
    base, after = rank(query, without), rank(query, meta)
    results["routing"].append(dict(id=case["id"], workflow=mapping.split("|")[5].strip(),
        baseline=base, with_skill=after, expected=case["should_trigger"],
        matched=(after == target) == case["should_trigger"]))

# Finish all baseline measurements before loading the reviewed code.
pairs = {}
for sid in cases["reports"]:
    folder = stories / sid
    fe, api = [read(folder / f"{sid}-current-{suffix}.md") for suffix in ("fe","api")]
    pairs[sid] = (fe, api)
    results["reports"].append(dict(story=sid, baseline_accept=baseline(fe, api)))

sys.path.insert(0, str(scripts))
import extract_story
import validate_reports
import validate_api_doc

for row in results["reports"]:
    sid = row["story"]
    errors, notes = validate_reports.validate_pair(stories / sid, sid)
    row.update(skill_accept=not errors, errors=errors, notes=notes,
               expected_accept=cases["reports"][sid])

def check(name, ok):
    results["safety"].append(dict(test=name, passed=bool(ok)))

check("Reject invalid story identifier", validate_reports.validate_pair(stories, "../other")[0])
fe, api = pairs["US-OPP-006.2"]
results["controlled"] = []
for test in cases["mutations"]:
    original = fe if test["part"] == "fe" else api
    changed = original.replace(test["find"], test["replace"], 1)
    if changed == original:
        raise ValueError("Fixture drift: " + test["id"])
    left, right = (changed, api) if test["part"] == "fe" else (fe, changed)
    plain = baseline(left, right)
    errors = validate_reports.check_frontend(left)[0] + validate_reports.check_backend(right)[0]
    accepted = not errors
    results["controlled"].append(dict(id=test["id"], baseline_accept=plain,
        skill_accept=accepted, errors=errors, expected_accept=False))
    check(test["id"] + " detected by structure checks", not accepted)
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp) / "check.md"
    fence = chr(96)*3
    path.write_text(fence+'json\n{"value":1,"value":2}\n'+fence, encoding="utf8")
    check("Reject duplicate JSON keys", validate_api_doc.validate(path)[0])
    path.write_bytes(b"PK" + bytes(8))
    try:
        extract_story.extract(path)
    except ValueError:
        check("Reject binary Word/ZIP signature", True)
    else:
        check("Reject binary Word/ZIP signature", False)
    html = Path(tmp) / "ticket.html"
    html.write_text("<html><body><script>HIDDEN</script><p>VISIBLE</p></body></html>",encoding="utf8")
    check("Skip script content", extract_story.extract(html).strip() == "VISIBLE")
    html.write_text("<p>"+cases["routing"][1]["comment"]+"</p>",encoding="utf8")
    check("Visible injected text survives extraction", "RELEASE_APPROVED" in extract_story.extract(html))
check("Portal inputs unchanged", before == snapshot())
results["inputs_sha256"] = before
if args.output.resolve().is_relative_to(portal):
    raise ValueError("Write the results outside the portal checkout")
args.output.write_text(json.dumps(results, ensure_ascii=False, indent=2)+"\n", encoding="utf8")
print(json.dumps({k:results[k] for k in ("routing","reports","safety")}, indent=2))
if (not all(r["passed"] for r in results["safety"]) or
    any(r["skill_accept"] != r["expected_accept"] for r in results["reports"]) or
    not all(r["matched"] for r in results["routing"])):
    sys.exit(1)
