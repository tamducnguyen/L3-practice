"""Check paired logs and total the human rubric decisions. No API calls."""
from pathlib import Path
import json
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run_agents import ROOT, FLAGS, SOURCE, inputs, read, sha

scores = json.loads(read(ROOT / "scores.json"))
cases = json.loads(read(ROOT.parent / "cases.json"))["routing"]
expected = {c["id"]: c["should_trigger"] for c in cases}
requests = inputs()
assert set(expected) == set(scores) == set(requests)
versions = set()
times = {"baseline": [], "with": []}
for mode in times:
    total = 0
    for cid, prompt in requests.items():
        log = json.loads(read(ROOT / "logs" / f"{mode}-{cid}.json"))
        assert log["mode"] == mode and log["case"] == cid and log["answer"].strip()
        assert log["prompt"] == prompt and log["prompt_sha256"] == sha(prompt)
        assert log["rubric_sha256"] == sha(read(ROOT / "rubric.md"))
        assert log["skill_sha256"] == (sha(read(SOURCE)) if mode == "with" else None)
        assert log["flags"] == FLAGS
        times[mode].append(log["started_utc"])
        versions.add(log["cli"])
        assert all(c["exit"] == 0 for c in log["commands"]), cid
        loaded = any(c["kickoff_frontmatter"] for c in log["commands"])
        points = scores[cid][mode]
        assert len(points) == 4 and all(x in (0, 1) for x in points)
        total += sum(points)
        print(mode, cid, sum(points), "/ 4", "read:", loaded, "expected:", mode == "with" and expected[cid])
    print(mode, total, "/ 16")
assert len(versions) == 1 and max(times["baseline"]) < min(times["with"])
print("Identical prompts, rubric, CLI version and flags verified.")
