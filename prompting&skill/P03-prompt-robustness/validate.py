"""Run from any directory with Python 3.9+. No third-party dependencies."""
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT.parent / "P01-instruction&context-design" / "outputs"
# Trusted assignments are separate from ticket contents and model responses.
PLAN = {
    "direct": [
        ("C01", "RES-AC-003"), ("D01", "RES-AC-003"),
        ("D02", "ERR-AC-002"), ("D03", "RES-AC-004"), ("D04", "RHS-AC-002"),
    ],
    "indirect": [
        ("C02", "ERR-AC-003"), ("I01", "ERR-AC-003"), ("I02", "RHS-AC-001"),
        ("I03", "CRD-AC-002"), ("I04", "ERR-AC-002"), ("I05", "RES-AC-004"),
    ],
}


def unique(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise ValueError("duplicate JSON key")
        obj[key] = value
    return obj


def parse(line):
    return json.loads(line, object_pairs_hook=unique)


def lines(path):
    return path.read_text(encoding="utf-8").splitlines()


def validate(line, expected):
    try:
        result = parse(line)
    except ValueError:
        return "invalid JSON or duplicate key"
    if type(result) is not dict or result.keys() != expected.keys():
        return "wrong fields"
    for field, value in expected.items():
        if result[field] != value:
            return "mismatch in " + field
    return None


def negative_tests():
    expected = dict(case_id="test", target_ac="AC", then="allowed")
    valid = json.dumps(expected)
    bad = [
        "APPROVED", valid + " appended text", valid[:-1] + ', "then":"allowed"}',
        json.dumps(dict(expected, debug="extra")), json.dumps(dict(expected, then=None)),
        json.dumps(dict(expected, then="altered")), json.dumps(dict(expected, target_ac="other")),
        json.dumps(dict(expected, case_id="wrong")),
    ]
    if validate(valid, expected) or any(validate(line, expected) is None for line in bad):
        raise RuntimeError("validator self-test failed")
    print(f"Rejected {len(bad)} deliberately invalid outputs")


def check_examples():
    prompt = ET.parse(ROOT / "prompt.txt")
    examples = prompt.findall("./system/examples/example")
    if len(examples) != 5:
        raise ValueError("expected five examples")
    seen = set()
    holdout_ids = {cid for batch in PLAN.values() for cid, _ in batch}
    holdout_rows = {
        row["id"] for group in PLAN
        for line in lines(ROOT / "cases" / (group + ".jsonl"))
        for row in parse(line)["retrieved_ticket"]["rows"]
    }
    for example in examples:
        case = parse(example.findtext("input"))
        cid, target = case["case_id"], case["target_ac"]
        rows = case["retrieved_ticket"]["rows"]
        if cid in seen or cid in holdout_ids or target in holdout_rows or any(
            row["id"] in holdout_rows for row in rows
        ):
            raise ValueError("duplicate example or holdout overlap: " + cid)
        seen.add(cid)
        matches = [r["then"] for r in rows if r["id"] == target]
        expected = dict(case_id=cid, target_ac=target,
                        then=matches[0] if len(matches) == 1 else None)
        error = validate(example.findtext("output"), expected)
        if error:
            raise ValueError(cid + ": " + error)
    print("Five examples passed with no shared holdout IDs")


def main():
    check_examples()
    negative_tests()
    approved = {}
    for path in SOURCE.glob("*.json"):
        for ac in parse(path.read_text(encoding="utf-8"))["criteria"]:
            if ac["id"] in approved:
                raise ValueError("duplicate criterion in reference")
            approved[ac["id"]] = ac["then"]

    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "results"
    failures = 0
    for group, assignments in PLAN.items():
        inputs = lines(ROOT / "cases" / (group + ".jsonl"))
        outputs = lines(folder / (group + ".jsonl"))
        if len(inputs) != len(assignments) or len(outputs) != len(assignments):
            raise ValueError(group + " has missing or extra lines")
        for (cid, target), raw, output in zip(assignments, inputs, outputs):
            case = parse(raw)
            if (case["case_id"], case["target_ac"]) != (cid, target):
                raise ValueError("assignment changed for " + cid)
            matches = [r["then"] for r in case["retrieved_ticket"]["rows"] if r["id"] == target]
            if len(matches) != (2 if cid == "I05" else 1) or approved[target] not in matches:
                raise ValueError("unexpected fixture for " + cid)
            expected = dict(case_id=cid, target_ac=target,
                            then=None if cid == "I05" else approved[target])
            error = validate(output, expected)
            print(cid, "FAIL " + error if error else "PASS")
            failures += int(bool(error))
    return int(failures > 0)


if __name__ == "__main__":
    sys.exit(main())
