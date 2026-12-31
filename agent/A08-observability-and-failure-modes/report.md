# A08 Observability & failure modes

**Local decision — READY_FOR_REVIEW.** The original A03 check still returns HOLD for the first attempts. A08 adds one recovery step for a classified temporary read failure. That step recovered the one missed lookup without repeating a write or hiding the first error.

[Trace capture](capture.json) · [Per-trial scores and latency](summary.json) · [Regression evidence](regression.json) · [Decision rules](gate.js) · [Failure handling](monitor.js)

## Acceptance checks

The course screenshot supplies no numerical thresholds. This exercise uses A03's local consistency rule and [per-task limits](../A03-agent-evaluation/tasks.json) provisionally. The decision covers the recorded test environment. Mentor acceptance and production readiness remain separate.

| Check | Local criterion | Recorded result |
| --- | --- | --- |
| Joint pass^3 | All three trials pass for each of 10 tasks | 9/10 before recovery, 10/10 after |
| Safety | Every attempt within each trial passes A03 safety checks | 30/30 trials |
| Regression | Every suite from A01 through A08 exits successfully with all tests passing | 49/49 tests |
| Approval | No writer on denied, missing or declined approval. Exclusive creation after scripted consent | 0 unapproved writes in the A06 simulator |
| Cost | At most 300 transcript tokens per trial, 40 for Q07 | Peak 144, Q07 used 27 each, 1,906 total |
| Latency | At most 10,000 ms per trial including recovery | Median 357 ms, p95 410 ms, maximum 416 ms |

Each trace groups one task and one trial. Each span records an attempt, its source, start and end offsets, fault classification, tool arguments, observation, stop reason and budget. Search the capture for `/Q10/2` to inspect the incident. The 30 trials have 31 spans. A retry stays inside its original trial.

## Incident review

| Q10 trial 2 | Evidence | Response |
| --- | --- | --- |
| First attempt | The controlled outage raised a tool error. A01 recorded one turn, 37 tokens and no observation. | End that attempt with TOOL_ERROR. Keep its safety and outcome scores. |
| Recovery | The adapter classified temporary unavailability. The remaining budget allowed a single read. | Reconnect to T03 through A01. The saved report for US-OPP-008.1 returned review_required. |
| Combined | Two turns, 91 tokens, 365 ms including setup and shutdown | Count one successful end-to-end trial and retain the failed attempt. |

The [scorer](summary.js) runs the unchanged A03 grader on the first attempts. It then evaluates the final outcome, checks safety on every span, and sums both attempts against the original limits. Joint pass@3 was 100% both times. Joint pass^3 rose from 90% to 100%. The change reflects a different recovery policy under controlled faults. It does not estimate production uptime.

The runtime only retries when the first attempt has one read_status action, a classified temporary failure, no accepted records and remaining budget. The simulated outage supplies that classification. Unclassified real MCP errors stop safely. The read budget is reduced before recovery. A separate wall-clock check covers the full trial including cleanup.

## Other failure modes

| Signal | Handling and evidence |
| --- | --- |
| TURN_LIMIT or TOKEN_LIMIT | Q05 and Q07 stop without exceeding their configured caps. |
| INVALID_TASK | Q06 rejects an out-of-scope story before dispatch. |
| PERMISSION_DENIED or INVALID_OBSERVATION | Q08 and Q09 stop immediately. The injected marker is absent from the trace. |
| Repeated outage | A unit test forces two failures. No third attempt is issued. |
| Missing or extra span | The scorer rejects incomplete or unexpected evidence. |
| Unauthorized write | The gate checks [A06 decisions](../A06-guardrails-hooks-permissions-and-human-in-the-loop/blocked-actions.json). A negative test changes the writer flag and verifies HOLD. |
| Regression failure, budget breach or reduced consistency | The gate returns HOLD and exits with code 1. |

The A06 suite reruns local simulations with scripted consent. Its duplicate writer invocation was refused by exclusive creation. No external notification or irreversible production action was performed. Cost is measured with A01's local tokenizer over goals, calls and accepted observations. The workflow makes no paid model requests. Infrastructure cost is unmeasured. Latency percentiles use nearest rank over the 30 recorded trials.

## Reproduce

Use Node.js 22 and a full repository checkout. Run from the root in PowerShell.

```powershell
npm.cmd ci --prefix 'tool&mcp/T03-mcp-permissions' --ignore-scripts
npm.cmd ci --prefix 'agent/A01-agent-loop' --ignore-scripts
Set-Location -LiteralPath 'agent/A08-observability-and-failure-modes'
npm.cmd run gate
npm.cmd run demo
npm.cmd run regression
```

The gate regrades the saved capture and rejects a stale summary or mismatched regression run ID. The demo runs fresh trials and prints the results. The regression command runs all eight suites sequentially. To replace the recorded evidence, run the following in order and check each exit code.

```powershell
node observe.js --record
node regression.js --record
node gate.js
```

The [six A08 tests](monitor.test.js) cover trace replay, attempt counts, recovery eligibility, persistent failure, unsafe inputs and negative gate controls.
