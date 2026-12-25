# S05 · Skill runtime, tools, scripts and permissions

[Skill folder](.agents/skills/prepare-portal-report/) · [SKILL.md](.agents/skills/prepare-portal-report/SKILL.md) · [Fixed script](.agents/skills/prepare-portal-report/scripts/prepare.py) · [Permission table](.agents/skills/prepare-portal-report/permissions.md) · [Test results](results.json)

## Why this operation needs a script

[S03](../S03-skill-testing-and-safety/report.md) found that the AI Insights report still contained a `Mock Similarity` column. The current Operation Portal kickoff contract excludes it. Each cell can hold evidence, and removing a column by hand can shift the completion rating or erase adjacent notes.

The agent chooses the requested story and explains the preview. The script locates the component tables, checks their headings and widths, and removes the same column from the header, separator and data rows in memory. It leaves other sections untouched. An unsupported table stops the operation before a file is created.

## Permission decisions

| Tool or action | Access needed | Reason and boundary |
| --- | --- | --- |
| Agent reads the skill | Read instructions and [examples](.agents/skills/prepare-portal-report/references/examples.md) | Distinguish a preview, an explicit save and an unrelated request. |
| Python preview | Execute Python and read the selected frontend report | Determine exactly how many rows would change. No write permission is needed. |
| Python save | Read the same source and create one sibling review file | An explicit request and the preview digest are required. Exclusive creation protects an existing review. |
| Replace, delete, publish or access the network | None | These actions are outside the task. The script never performs them. |

The agent is responsible for confirming the user’s intent. The digest checks that the bytes being processed match the preview. The runtime inherits OS permissions, so use a read-only environment for previews and a trusted local working folder for saves. See the [full runtime permissions](.agents/skills/prepare-portal-report/permissions.md) for failure handling.

## Evidence from the portal

I checked the current kickoff instructions in `isu-operation-portal-client/.agents/skills` and the two underwriting stories mapped in section 8 of the Life implementation specification. I ran previews in their original story folders, then passed the proposed text in memory to the [S01 frontend structural checker](../S01-agent-skill-anatomy/.agents/skills/op-portal-task-kickoff/scripts/validate_reports.py).

| Story | Tables inspected | Rows affected | Structural errors before | After preview | Files created in portal |
| --- | ---: | ---: | ---: | ---: | ---: |
| US-OPP-006.1 · AI Insights | 1 | 6 | 2 | 0 | 0 |
| US-OPP-006.2 · Summary | 2 | 0 | 0 | 0 | 0 |

The two errors on AI Insights had one cause. The obsolete column violated both the allowed-column rule and the required column order. The Summary report was already compliant. Both source files remained byte-for-byte unchanged. These checks cover table structure only. They do not establish whether the underlying assessments are correct.

## Reproduce the tests

Run from this checkpoint folder with Python 3.10 or newer. The [test suite](test_runtime.py) uses only the standard library for its isolated tests.

```sh
python -I -B test_runtime.py
python -I -B test_runtime.py --portal
```

The first command runs 12 checks in temporary folders. It exercises the actual save operation, stale preview refusal, overwrite protection, path validation, invalid tables, input size limits and preservation of unrelated content. The second adds four checks using the sibling Operation Portal checkout and the S01 checker. All 16 passed. The skill also passed the skill-creator structural validator.

## Run a preview

In PowerShell, start in this checkpoint folder. Resolve the script path before switching directories.

```powershell
$script = (Resolve-Path -LiteralPath '.agents/skills/prepare-portal-report/scripts/prepare.py').Path
Push-Location -LiteralPath '../../../isu-operation-portal-client/docs/requirement/user-stories/US-OPP-006.1'
try {
    python -I -B $script US-OPP-006.1
} finally {
    Pop-Location
}
```

The preview returns counts and a digest without printing report content. For an explicitly requested save, use the same working folder and append `--save <preview-sha256>` to the Python command. The only possible new report is `US-OPP-006.1-current-fe-review.md`. A changed source requires another preview. An existing destination stops the script.

The skill combines P01’s explicit input and output boundaries, P02’s worked decisions, P03’s treatment of ticket text as untrusted data, S01’s skill structure, S03’s regression cases and S04’s trigger exclusions.
