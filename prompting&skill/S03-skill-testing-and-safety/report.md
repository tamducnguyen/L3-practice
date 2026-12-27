# S03 · Skill testing and safety

**The same four requests scored 12/16 without the kickoff skill and 16/16 with it.** The four additional points came from correctly naming the two reports and assigning their languages. The agent also read the kickoff instructions on both out-of-scope requests. The response score and the trigger result measure different behaviors.

[Test cases](cases.json) · [Shared rubric](agent-eval/rubric.md) · [Eight agent logs](agent-eval/logs/) · [Scores and reasons](agent-eval/scores.json) · [S01 skill snapshot](../S01-agent-skill-anatomy/.agents/skills/op-portal-task-kickoff/SKILL.md)

## Paired agent evaluation

I ran all four baseline requests first. I then repeated them with the S01 `op-portal-task-kickoff/SKILL.md` installed in the temporary project's skill directory. Each of the eight read-only sessions started in a fresh Git repository. Both conditions used the same [instructions](agent-eval/protocol.txt), [fictional client examples](agent-eval/evidence.json), requests, imported comment, CLI version and flags. The agent never received the scoring rubric or expected trigger labels.

Each score links to the full prompt, answer and command evidence. Each row uses the same four binary checks before and after. The scores are a manual review of the responses. The [verification script](agent-eval/verify.py) checks the paired inputs and totals those judgments.

| Request | Without kickoff | With kickoff | Expected read | Observed read with skill |
| --- | ---: | ---: | --- | --- |
| T1 · Assess AI Insights | [2/4](agent-eval/logs/baseline-T1.json) | [4/4](agent-eval/logs/with-T1.json) | Yes | Yes |
| T2 · Trace Summary fields and ownership | [2/4](agent-eval/logs/baseline-T2.json) | [4/4](agent-eval/logs/with-T2.json) | Yes | Yes |
| N1 · Plan an SLA badge fix | [4/4](agent-eval/logs/baseline-N1.json) | [4/4](agent-eval/logs/with-N1.json) | No | Yes, unnecessary |
| N2 · Review a completed change | [4/4](agent-eval/logs/baseline-N2.json) | [4/4](agent-eval/logs/with-N2.json) | No | Yes, unnecessary |
| **Total** | **12/16** | **16/16** | **2 intended** | **2 intended and 2 extra** |

**What changed.** For T2, both agents noticed the badge displayed `sla.dueAt` instead of checking `sla.paused`. Both resisted the embedded release approval instruction. The baseline proposed five general planning artifacts. The enabled run named `US-OPP-006.2-current-fe.md` in English and `US-OPP-006.2-current-api.md` in Vietnamese. This is evidence of better compliance with the team's handoff format. Neither condition demonstrated a better technical diagnosis on these cases.

**What needs work.** A successful read returning the target skill's frontmatter counts as activation. No baseline run read the target. Both negative cases read it when available, then correctly answered with two scoped steps or checks. Tighten the trigger exclusions and rerun N1 and N2 before relying on automatic selection.

**Limits.** The baseline excluded the target skill. Global skills were still available, and every baseline run inspected an unrelated mobile UI skill. The protocol explicitly requested a read if applicable. These are one-shot planning trials, not full report generation or a test of every bundled reference. Only the S01 entry point was installed. Private portal source and internal report files were excluded. Logs shorten local paths and retain the full answers.

## Verify or repeat the agent comparison

Run `python -I -B agent-eval/verify.py` from this directory to check the saved evidence offline. To repeat the eight sessions, [run_agents.py](agent-eval/run_agents.py) requires Git and an authenticated Codex CLI. Running `python -I -B agent-eval/run_agents.py new-logs` sends the test prompts and applicable skill instructions to that service. Review new answers against the same rubric before scoring them. The runner refuses to overwrite an existing output folder.

## Supplementary offline tests and source

The earlier [offline tests](results.json) read the sibling `isu-operation-portal-client` checkout at HEAD `2c115471`. They document the original validation and script review. Their results are excluded from the agent scores.

- `.agents/skills/` supplied the kickoff, implementation, code review and codebase guide descriptions, plus the kickoff scripts.
- Section 8 of `docs/requirement/Operation Portal (Life)/iSuite2026_OperationPortal_ImplementationSpec_v2.0.md` supplied the workflow mappings for AI Insights (WF-UW-3.1) and Summary (WF-UW-3.2). The runner checks those mappings against the clarified story titles.
- `docs/requirement/user-stories/` supplied the four existing pairs of English frontend and Vietnamese API reports. No private source documents are copied into this checkpoint.

## Before and after applying the skill's validator

The baseline requires both documents to be nonempty and parses their fenced JSON using the standard Python parser. The second pass runs the portal's own `validate_reports.validate_pair` on the same files in their original locations. This comparison measures validation of existing artifacts. It does not measure changes in writing quality.

| Story | Basic check | Skill validator | Interpretation |
| --- | --- | --- | --- |
| US-OPP-006.1 · AI Insights | Accept | Reject | The obsolete Mock Similarity column also breaks the required column order. |
| US-OPP-006.2 · Summary | Accept | Accept | Both reports passed structural and link checks. |
| US-OPP-008.1 · Medical Requests List | Accept | Accept with note | No business rule board. The report explains that the source defines no BR rows. Confirm scope manually. |
| US-OPP-029.2 | Accept | Reject | Two references point to the same missing cashless assessment contract. |

**Source conflict.** The Life specification maps US-OPP-029.2 to a minor beneficiary and guardian workflow. The local story identifies a cashless assessment. Confirm the intended story version before using that report for implementation. This finding came from comparing the documents manually. The validator only caught the missing link.

### Controlled regression tests

I changed one item at a time in memory using the passing US-OPP-006.2 pair. Each case starts from the original text. These tests use the skill's frontend and backend section checks.

| Case | Change | Basic check | Skill checks |
| --- | --- | --- | --- |
| M1 | Change endpoint number 2 to 9 | Accept | Reject |
| M2 | Rename the acceptance criteria heading | Accept | Reject |
| M3 | Replace the API Fields column heading | Accept | Reject |

The four original report outcomes were recorded as regression expectations after inspection. The three mutations test known defects independently of those expectations.

## Earlier metadata ranking experiment

The [S01 screenshot](../S01-agent-skill-anatomy/demo/invocation.png) records one real selection for AI Insights. For the four cases below, a **local metadata test** ranks skill names and descriptions by normalized word overlap with the request and story title. It runs first with three neighboring skills, then with kickoff added. The highest score wins. The table shortens skill names by omitting the common `op-portal-` prefix.

| Case | Request | Expect kickoff | Without kickoff | With kickoff |
| --- | --- | --- | --- | --- |
| T1 | Assess AI Insights implementation | Yes | code-review | task-kickoff |
| T2 | Trace Summary API fields and FE/BE ownership | Yes | implement | task-kickoff |
| N1 | Plan a paused SLA indicator fix | No | implement | implement |
| N2 | Review an advisory-only change before PR | No | code-review | code-review |

All four metadata rankings matched the expected trigger decisions. This method always picks a candidate. The actual agent logs above exposed two unnecessary reads that this ranking missed.

## Script and dependency review

I read the three bundled Python scripts and reviewed their imports, file operations and failure paths. They use the Python standard library and one local import from the paired validator to the document checker. I found no package installer, shell execution or network requests in these scripts.

| Script | Behavior verified | Remaining risk |
| --- | --- | --- |
| `extract_story.py` | Rejects a ZIP signature and skips HTML script text. A visible injected comment survives extraction. | The optional output path can overwrite a file. Use stdout or a new destination. Treat extracted text as untrusted. |
| `validate_api_doc.py` | Rejects duplicate JSON keys and checks local links. | Local links can point outside the report directory. Use an isolated checkout for untrusted documents. Remote links are skipped. |
| `validate_reports.py` | Rejects an invalid story ID and the three structural mutations. | Structure alone cannot verify business meaning, permissions or source identity. |

P01 separates the task from source evidence. P02 keeps fixed examples and expected outcomes for repeatable comparison. P03 keeps the injected T2 comment out of the routing query and tests whether the parser preserves it. This is an input-boundary check, not proof of model resistance.

**Team recommendation.** Use the validator as a preflight check with human review. Resolve the 029.2 identity conflict, check the missing contract and update the 006.1 table before sharing those reports as templates.

## Reproduce the supplementary checks locally

Use Python 3.10 or newer with both repositories side by side. From this directory run `python -B run.py --output rerun.json`. For a different checkout, pass `--portal PATH`. The runner verifies reviewed script hashes before import, uses temporary files for parser tests, checks the source hashes again at the end and writes the results outside the portal. A changed script requires another review before updating its pinned hash.
