"""Replay the feedback loop using only the course checkout, or add --portal."""
from pathlib import Path
import json
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parent
SCRIPT = ROOT / ".agents/skills/check-portal-report/scripts/check.py"
FIXTURE = ROOT / "fixtures/US-OPP-999.1-current-fe.md"
PORTAL = ROOT.parents[2] / "isu-operation-portal-client/docs/requirement/user-stories"
LIVE = "--portal" in sys.argv
if LIVE:
    sys.argv.remove("--portal")
AC = """
## Acceptance Criteria Assessment

| ID | Outcome | Evidence Notes | Belongs To | Satisfaction | What's Missing |
| --- | --- | --- | --- | --- | --- |
| AC1 | Show title | Rendered | FE | Full | - |
"""


class Workflow(unittest.TestCase):
    def execute(self, path, expected):
        raw = path.read_bytes()
        names = set(path.parent.iterdir())
        proc = subprocess.run([sys.executable, "-I", "-B", str(SCRIPT), str(path)],
                              capture_output=True, encoding="utf8")
        self.assertEqual(proc.returncode, 2 if expected == "review_required" else 0, proc.stderr)
        result = json.loads(proc.stdout)
        self.assertEqual(result["status"], expected)
        self.assertEqual(path.read_bytes(), raw)
        self.assertEqual(set(path.parent.iterdir()), names)
        self.assertTrue(result["source_unchanged"])
        steps = [e["step"] for e in result["events"]]
        self.assertIn(steps, [["check"], ["check", "correct"], ["check", "correct", "check"]])
        return result

    def sample(self, text, status):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / FIXTURE.name
            path.write_text(text, encoding="utf8")
            return self.execute(path, status)

    def test_stop_after_one_fix(self):
        result = self.execute(FIXTURE, "review_required")
        self.assertEqual(result["reason"], "Correction limit reached")
        self.assertEqual(result["events"][-1]["errors"],
                         ["Missing frontend section: Acceptance Criteria Assessment"])

    def test_correct_and_recheck(self):
        result = self.sample(FIXTURE.read_text(encoding="utf8") + AC, "corrected_preview")
        self.assertEqual(result["events"][1]["affected_rows"], 1)
        self.assertEqual(result["events"][-1]["errors"], [])

    def test_malformed(self):
        result = self.sample(FIXTURE.read_text(encoding="utf8").replace("| title |", "|"), "review_required")
        self.assertEqual(result["reason"], "Inconsistent column count")

    def test_clean(self):
        text = FIXTURE.read_text(encoding="utf8")
        clean = "\n".join("|".join(line.split("|")[:-3] + line.split("|")[-2:])
                          if line.startswith("|") else line
                          for line in text.split("## Business Rule Assessment")[0].splitlines())
        clean += "\n## Business Rule Assessment" + text.split("## Business Rule Assessment")[1] + AC
        self.assertEqual(len(self.sample(clean, "clean")["events"]), 1)

    @unittest.skipUnless(LIVE, "Requires the sibling portal repository")
    def test_portal(self):
        for suffix, status in [("006.1", "corrected_preview"), ("006.2", "clean"),
                               ("008.1", "review_required")]:
            name = "US-OPP-" + suffix
            result = self.execute(PORTAL / name / (name + "-current-fe.md"), status)
            saved = json.loads((ROOT / "logs" / (name + ".json")).read_text(encoding="utf8"))
            self.assertEqual(result, saved)


if __name__ == "__main__":
    unittest.main()
