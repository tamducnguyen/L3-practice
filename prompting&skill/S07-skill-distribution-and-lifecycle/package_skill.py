"""Build a new standalone skill folder. Never overwrite a previous release."""
from pathlib import Path
import argparse

ROOT = Path(__file__).resolve().parent
COURSE = ROOT.parent
NAME = "check-portal-report"
VERSION = "1.1.0"
SOURCE = COURSE / "S06-skill-instructions-workflows-and-feedback-loops/.agents/skills" / NAME
S01 = COURSE / "S01-agent-skill-anatomy/.agents/skills/op-portal-task-kickoff/scripts"
S05 = COURSE / "S05-skill-runtime-tools-scripts-and-permissions/.agents/skills/prepare-portal-report/scripts"
FILES = {part: SOURCE / part for part in (
    "SKILL.md", "references/decisions.md", "scripts/check.py")}
FILES.update({
    "scripts/runtime/validate_reports.py": S01 / "validate_reports.py",
    "scripts/runtime/validate_api_doc.py": S01 / "validate_api_doc.py",
    "scripts/runtime/prepare.py": S05 / "prepare.py",
    "CHANGELOG.md": ROOT / "CHANGELOG.md",
})


def build(parent):
    contents = {name: src.read_bytes() for name, src in FILES.items()}
    if f'version: "{VERSION}"' not in contents["SKILL.md"].decode("utf8"):
        raise ValueError("Version mismatch")
    dest = parent / NAME
    dest.mkdir(parents=True, exist_ok=False)
    for name, data in contents.items():
        target = dest / name
        target.parent.mkdir(exist_ok=True, parents=True)
        with target.open("xb") as stream:
            stream.write(data)
    return dest


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("staging_directory", type=Path)
    print(build(parser.parse_args().staging_directory))
