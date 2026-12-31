# O01 Routing & worker orchestration

**Question** — Can a single review request check whether recovery was safe, stayed within budget and respected approval requirements? The existing records contain all three kinds of evidence. The work is independent until the coordinator combines the results.

[Coordinator](orchestrator.cjs) · [Worker handlers](worker.cjs) · [Recorded dispatches and results](run-log.json) · [Tests](orchestrator.test.cjs)

## Try simple routing first

I ran the [single-route baseline](router.cjs) on [eight labeled cases](cases.json) before building the worker pool. It accepts a list of typed signals from a QA form. Unknown, empty or oversized requests are rejected in full. A request mapping to one role goes directly to that role. Mixed requests go to manual review.

The [baseline log](baseline.json) shows why orchestration is useful here. R4, R5 and R7 required more than one role. The comparison measures whether each request got the full expected assignment, including correct rejections. It does not measure natural language understanding or execution speed.

| Request group | Cases | Simple routing | With orchestration |
| --- | --- | ---: | ---: |
| One distinct role | R1, R2, R3 | 3/3 | 3/3 |
| Multiple roles | R4, R5, R7 | 0/3 | 3/3 |
| Invalid input | R6, R8 | 2/2 | 2/2 |
| Total | 8 | 5/8 | 8/8 |

The final coordinator still uses the simple router first. Only mixed requests enter the multi-worker path.

## Assignment contracts

| Signal | Role | Input and responsibility |
| --- | --- | --- |
| retry | recovery | Check the [A08 trace](../A08-observability-and-failure-modes/capture.json) for one permitted retry using the [M01 recovery audit](../M01-agent-multiplexing/recovery.cjs). Other trials supply attempt counts only. |
| latency, tokens | budgets | Compare projected elapsed time, turns and token counts with [A03 limits](../A03-agent-evaluation/tasks.json) using the [M01 budget audit](../M01-agent-multiplexing/budgets.cjs). |
| approval | permissions | Check outcomes, prompts, writer calls and file counts in the seven [A06 simulator events](../A06-guardrails-hooks-permissions-and-human-in-the-loop/blocked-actions.json). |

These are deterministic Node.js worker threads using saved evidence. Each receives only the fields its audit needs. The dispatcher deduplicates roles and accepts no worker count, executable or file path from a request. A response must match its role and thread, with a boolean pass flag consistent with its violations array.

## One recorded run

In the [R5 event log](run-log.json), the four signals selected three jobs. Latency and tokens share one budget audit.

1. Thread 6 received recovery. Thread 7 received budgets. Permissions stayed queued.
2. Thread 7 returned the budget result and took permissions. The coordinator created no third thread.
3. The coordinator waited for all three results. The recovery audit found one successful retry. The budget audit counted 1,906 tokens and 37 turns over 30 trials with 410 ms p95 latency. All seven permission events matched expectations.
4. The combined result was **PASS**. This is a read-only assessment of the recorded evidence.

The hard cap is **two threads per coordinator process**. The pool starts at most two lanes, reuses each thread for queued jobs and terminates both before accepting another batch. A concurrent request receives COORDINATOR_BUSY. Each dispatched job has a ten-second timeout. A failed check, missing result, malformed reply or worker error prevents PASS. Thread IDs, timestamps and completion order can vary across runs.

## Reproduce

With Node.js 22 and a full repository checkout, run from the root in PowerShell. No dependency installation is required.

```powershell
Set-Location -LiteralPath 'agent/O01-routing-and-worker-orchestration'
npm.cmd run baseline
npm.cmd run demo
npm.cmd test
```

All seven tests passed. They replay the baseline, compare live routing with the labels, reconstruct in-flight assignments, test the concurrent request guard, check input filtering and deduplication, and verify HOLD for both a worker failure and a simulated unauthorized write.
