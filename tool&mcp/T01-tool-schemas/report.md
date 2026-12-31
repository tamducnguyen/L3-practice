# T01 · Tool schemas

[Tool definition](tool.json) · [Host](host.cjs) · [Recorded model calls](call-log.json) · [Demo](demo.cjs) · [Tests](host.test.cjs)

## Two requests, three proposals

The [recorded run](call-log.json) contains the CLI version, start time, exact prompts, model proposals, measured snapshot reads and host results. The model proposed JSON in three fresh sessions. Only the local host executed lookups.

| Log entry | Model argument | Host decision | Snapshot reads | Result |
| --- | --- | --- | ---: | --- |
| `direct[0]` | `US-OPP-008.1` | Accept on first try | 1 | `is_error: false`, `review_required` |
| `recovery[0]` | `006.1` | Reject the missing prefix | 0 | `is_error: true`, `INVALID_CALL` |
| `recovery[1]` | `US-OPP-006.1` | Accept the corrected ID | 1 | `is_error: false`, `corrected_preview` |

**Direct success.** The lookup worked. The [008.1 report](../../prompting&skill/S06-skill-instructions-workflows-and-feedback-loops/logs/US-OPP-008.1.json) needs human review because its business rule board is missing. This is a report status, so the tool returns `is_error: false`.

**Controlled error and recovery.** For “What is the saved report status for 006.1?” I deliberately asked the model to preserve the short ID on its first attempt. The host identified the invalid field, gave the required format and returned before opening the file. The next session received the failed proposal and feedback. It kept the numeric suffix and added the prefix. The [006.1 result](../../prompting&skill/S06-skill-instructions-workflows-and-feedback-loops/logs/US-OPP-006.1.json) records a correction preview in memory. No report was modified.

## What runs where

1. The [schema](tool.json) advertises `get_report_status`, its read-only purpose and the required string argument `story_id`. It forbids unknown arguments.
2. The [demo](demo.cjs) asks the model for a JSON proposal. This is a local tool-calling demonstration using model-generated JSON. There is no MCP transport or live issue tracker.
3. The [host](host.cjs) parses the proposal, checks the exact tool name and validates the arguments with Ajv. A schema failure returns `is_error: true` and a reason with the expected format. Invalid calls never reach the file reader.
4. For the demo, the host also checks that the proposal matches the story assigned by the scenario. Even a valid switch from 006.1 to 006.2 fails with `STORY_MISMATCH` before a read. The demo permits one retry for `INVALID_CALL` or `STORY_MISMATCH`. Standalone stdin calls have no separate request context and can select any of the three [allowlisted snapshots](../../prompting&skill/S06-skill-instructions-workflows-and-feedback-loops/logs/). An unknown ID returns `NOT_IN_SNAPSHOT`. The model has no path parameter.
5. Only the ID, status and source label are returned on success. Missing or mismatched reports produce a structured error without exposing paths or report text.

## Reproduce

Keep the S06 folder in its repository location. In PowerShell with Node.js 22, run the following commands from this checkpoint folder.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd test
'{"name":"get_report_status","arguments":{"story_id":"006.1"}}' | node host.cjs
'{"name":"get_report_status","arguments":{"story_id":"US-OPP-006.1"}}' | node host.cjs
```

The first manual call intentionally exits with code 1. The second exits with code 0. All 21 tests passed after a clean install. The offline suite replays all three saved proposals and checks the exact prompts, host feedback, read counts and results. It also tests wrong-story substitutions, unexpected properties, missing or mismatched snapshots and the retry limit.

For a fresh model run, use `npm.cmd run demo` with an authenticated Codex CLI. It sends the public tool contract, example request and any correction feedback to the model. The lookup runs locally. The demo prints a new trace without overwriting the recorded evidence. Model output can vary.
