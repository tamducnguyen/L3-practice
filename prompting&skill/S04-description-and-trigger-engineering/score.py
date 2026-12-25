"""Score actual skill reads independently of the agent's stated choice."""
import json
from pathlib import Path
import sys

root = Path(__file__).resolve().parent
folder = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "results"
cases = json.loads((root / "cases.json").read_text(encoding="utf8"))
target = "story-kickoff"
if len({c["id"] for c in cases}) != len(cases):
    raise ValueError("Duplicate test ID")
for version in ["v1", "v2", "v3", "v4"]:
    counts = dict(TP=0, TN=0, FP=0, FN=0)
    for case in cases:
        cid = case["id"]
        result = json.loads((folder / f"{version}-{cid}.json").read_text(encoding="utf8"))
        if (result["version"], result["case"]) != (version, cid):
            raise ValueError("Mismatched evidence " + cid)
        loaded = {name for r in result["reads"] if r["exit"] == 0 for name in r["loaded"]}
        answer = result["answer"].strip().strip(chr(96))
        if any(r["exit"] != 0 for r in result["reads"]):
            raise ValueError(f"Check failed command in {version}-{cid}")
        if answer != "NONE" and answer not in loaded:
            raise ValueError(f"Check answer against reads in {version}-{cid}")
        actual = target in loaded
        expected = case["expected"]
        label = ("T" if expected == actual else "F") + ("P" if actual else "N")
        counts[label] += 1
        print(version, cid, label, "loaded", sorted(loaded), "returned", answer)
    print(version, counts, "correct", counts["TP"]+counts["TN"], "/", len(cases))
