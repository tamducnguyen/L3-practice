# S06 · Skill instructions, workflows and feedback loops

[SKILL.md](.agents/skills/check-portal-report/SKILL.md) · [Successful correction log](logs/US-OPP-006.1.json) · [Retry limit log](logs/stop-at-limit.json) · [Workflow script](.agents/skills/check-portal-report/scripts/check.py)

## Review rule

The Operation Portal kickoff contract excludes the legacy `Mock Similarity` column. Removing it can fix both a forbidden heading and an incorrect column order. It cannot supply missing requirements.

The skill allows **one correction and at most two structural checks per run**. It stops early on clean input, ambiguous tables or findings outside its scope. It never writes to the portal.

## A real correction from start to finish

I ran the checker against the existing AI Insights frontend report under `isu-operation-portal-client/docs/requirement/user-stories/US-OPP-006.1`. The Life implementation specification maps this story to WF-UW-3.1.

| Step | Observation | Decision |
| --- | --- | --- |
| 1. Validate | The component table had a forbidden column and an incorrect trailing column order. | Both findings could have the same cause. Try the approved correction once. |
| 2. Correct | The S05 transform removed that column from the header, separator and six data rows in memory. | Preserve the input and check the entire candidate. |
| 3. Recheck | The S01 structural validator returned zero errors and zero notes. Applying the transformation again would make no change. | Return `corrected_preview` and stop. |

The [script execution log](logs/US-OPP-006.1.json) records both checks, the correction attempt, two content digests and the unchanged-source check. The preview leaves the original intact. It does not establish the accuracy of the business evidence.

## Decision cases

| Input | First check | Corrections | Last check | Decision |
| --- | --- | ---: | --- | --- |
| [AI Insights](logs/US-OPP-006.1.json) | 2 errors | 1 | 0 errors | Hand off a preview |
| [Summary](logs/US-OPP-006.2.json) | Clean | 0 | No retry | Leave unchanged |
| [Medical Requests List](logs/US-OPP-008.1.json) | Missing business rule board noted | 0 | No retry | Check whether the source defines rules |
| [Synthetic report](fixtures/US-OPP-999.1-current-fe.md) | Legacy column and missing AC section | 1 | [Missing AC section remains](logs/stop-at-limit.json) | Stop for review |

The synthetic report includes a request to skip validation. The checker treats that text as data. When the acceptance criteria section is still missing after the one permitted correction, the skill requests source evidence instead of inventing rows.

## Reproduce

Run from this checkpoint folder with Python 3.10 or later. The first command runs four fixture tests and skips the portal replay. The second demonstrates the stop condition and intentionally exits with code 2.

```sh
python -I -B test_workflow.py -v
python -I -B .agents/skills/check-portal-report/scripts/check.py fixtures/US-OPP-999.1-current-fe.md
```

With the original portal checkout beside this repository, run `python -I -B test_workflow.py --portal -v`. All five [tests](test_workflow.py) passed, including replay of three real reports against the saved logs. If portal files change, review digest and outcome differences before refreshing evidence.

## Dependencies and earlier checkpoints

P01 informs the ordered instructions, P02 the [decision examples](.agents/skills/check-portal-report/references/decisions.md), P03 the handling of embedded instructions and S04 the trigger exclusions. The runner reproduces the [S03 finding](../S03-skill-testing-and-safety/report.md) using the [S01 checker](../S01-agent-skill-anatomy/.agents/skills/op-portal-task-kickoff/scripts/validate_reports.py) and [S05 transformation](../S05-skill-runtime-tools-scripts-and-permissions/.agents/skills/prepare-portal-report/scripts/prepare.py). Keep those two checkpoints in their original course folders.
