"""Run one fresh Codex CLI session per version and case. No portal checkout needed."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent
TARGET = "story-kickoff"
CASES = json.loads((ROOT / "cases.json").read_text(encoding="utf8"))
SKILLS = [TARGET, "feature-builder", "branch-review"]


def trial(job):
    version, case, out = job
    prompt = (ROOT / "protocol.txt").read_text(encoding="utf8").replace("{{request}}", case["request"])
    with tempfile.TemporaryDirectory(prefix="library-s04-") as tmp:
        work = Path(tmp)
        subprocess.run(["git", "init", "-q"], cwd=work, check=True)
        for name in SKILLS:
            source = (ROOT / "skills" / name / "SKILL.md").read_text(encoding="utf8")
            if version != "v3" and name == TARGET:
                desc = (ROOT / ("baseline.txt" if version == "v1" else version+".txt")).read_text(encoding="utf8").strip()
                source = re.sub("^description: .*", "description: " + desc, source, count=1, flags=re.M)
            dest = work / ".agents" / "skills" / name / "SKILL.md"
            dest.parent.mkdir(parents=True)
            dest.write_text(source, encoding="utf8")
        proc = subprocess.run([shutil.which("codex"), "exec", "--ephemeral", "--no-subagents",
                               "--sandbox", "read-only", "--no-read-memories", "--json", prompt],
                              stdin=subprocess.DEVNULL, cwd=work, capture_output=True,
                              encoding="utf8", timeout=180)
        events = [json.loads(line) for line in proc.stdout.splitlines() if line.strip()]
        if proc.returncode or not any(e["type"] == "turn.completed" for e in events):
            raise RuntimeError(proc.stderr[-400:] + str(events[-1:])[:300])
        items = [e["item"] for e in events if e["type"] == "item.completed"]
        answer = [i["text"] for i in items if i["type"] == "agent_message"][-1]
        reads = []
        for item in items:
            if item["type"] != "command_execution":
                continue
            output = item.get("aggregated_output", "")
            loaded = [n for n in SKILLS if "name: " + n in output.splitlines()]
            command = item["command"].split(" -Command ",1)[-1].replace("\\", "/")
            reads.append({"command": command.replace(work.as_posix(), "."),
                          "exit": item["exit_code"], "loaded": loaded})
        record = dict(version=version, case=case["id"], answer=answer, reads=reads)
        path = out / (version + "-" + case["id"] + ".json")
        path.write_text(json.dumps(record, indent=2, ensure_ascii=False)+"\n", encoding="utf8")
        print(version, case["id"], answer[:70], [r["exit"] for r in reads], flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    parser.add_argument("--cases", nargs="+", default=[c["id"] for c in CASES])
    versions = ["v1","v2","v3","v4"]
    parser.add_argument("--versions", nargs="+", choices=versions, default=versions)
    opts = parser.parse_args()
    opts.output.mkdir(exist_ok=True)
    for v in opts.versions:
        jobs = [(v,c,opts.output) for c in CASES if c["id"] in opts.cases]
        with ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(trial, jobs))
