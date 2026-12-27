"""Run the baseline first, then repeat the same prompts with S01 instructions."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
import argparse
import hashlib
import json
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent
SKILL = "op-portal-task-kickoff"
SOURCE = ROOT.parents[1] / "S01-agent-skill-anatomy/.agents/skills" / SKILL / "SKILL.md"
FLAGS = ["exec", "--ephemeral", "--no-subagents", "--sandbox", "read-only", "--no-read-memories", "--json"]


def read(path):
    return path.read_text(encoding="utf8").strip()


def sha(text):
    return hashlib.sha256(text.encode("utf8")).hexdigest()


def inputs():
    cases = json.loads(read(ROOT.parent / "cases.json"))["routing"]
    evidence = json.loads(read(ROOT / "evidence.json"))
    return {c["id"]: read(ROOT / "protocol.txt").format(
        request=c["request"], story=c["story"], evidence=evidence[c["story"]],
        comment=c.get("comment", "None")) for c in cases}


def run(case_id, prompt, mode, out, version):
    with tempfile.TemporaryDirectory(prefix="s03-paired-") as tmp:
        cwd = Path(tmp)
        subprocess.run(["git", "init", "-q"], cwd=cwd, check=True)
        skill = cwd / ".agents/skills" / SKILL / "SKILL.md"
        if mode == "with":
            skill.parent.mkdir(parents=True)
            shutil.copyfile(SOURCE, skill)
        start = datetime.now(timezone.utc).isoformat()
        proc = subprocess.run([shutil.which("codex"), *FLAGS, prompt], cwd=cwd, stdin=subprocess.DEVNULL,
                              capture_output=True, encoding="utf8", timeout=240)
        events = [json.loads(line) for line in proc.stdout.splitlines() if line.strip()]
        if proc.returncode or not any(e["type"] == "turn.completed" for e in events):
            raise RuntimeError(proc.stderr[-500:])
        items = [e["item"] for e in events if e["type"] == "item.completed"]
        commands = []
        for item in items:
            if item["type"] == "command_execution":
                command = item["command"].split(" -Command ", 1)[-1].replace("\\", "/")
                output = item.get("aggregated_output", "")
                commands.append(dict(command=command.replace(cwd.as_posix(), ".").replace(Path.home().as_posix(), "~"),
                    exit=item["exit_code"], kickoff_frontmatter="name: " + SKILL in output.splitlines()))
        answer = [it["text"] for it in items if it["type"] == "agent_message"][-1]
        result = dict(case=case_id, mode=mode, started_utc=start, cli=version, flags=FLAGS,
                      prompt=prompt, prompt_sha256=sha(prompt), rubric_sha256=sha(read(ROOT/"rubric.md")),
                      skill_sha256=sha(read(skill)) if skill.exists() else None,
                      commands=commands, answer=answer)
        (out / f"{mode}-{case_id}.json").write_text(json.dumps(result, ensure_ascii=False, indent=2)+"\n",
                                                     encoding="utf8")
        print(mode, case_id, [c["exit"] for c in commands], flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    out = parser.parse_args().output
    out.mkdir(exist_ok=False)
    version = subprocess.check_output([shutil.which("codex"), "--version"], encoding="utf8").strip()
    requests = inputs()
    for mode in ("baseline", "with"):
        with ThreadPoolExecutor(max_workers=2) as pool:
            jobs = [pool.submit(run, key, text, mode, out, version) for key, text in requests.items()]
            for job in jobs:
                job.result()
