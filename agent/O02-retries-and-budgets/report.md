# O02 Retries & budgets

**Result** — The agent recovered two lost replies with bounded backoff. When it could not finish the queue, it returned the verified assessment, the unfinished story ID and a stop reason.

[Retry and budget code](retry.js) · [Recorded failure log](failure-log.json) · [Fault injection demo](demo.js) · [Tests](retry.test.js)

## What failed

The queue checks US-OPP-008.1 followed by US-OPP-006.2 using the [T03 MCP client](../../tool%26mcp/T03-mcp-permissions/host.js). The first read returned `review_required`. In the first scenario, the adapter discarded two successful replies for the second story and raised `ECONNRESET` each time. The third attempt returned `clean`. Four real reads produced two distinct results.

The demo simulates lost replies, denial and a stalled tool. The log separates adapter attempts from actual MCP reads. The write case is rejected locally. No external service was disrupted.

| Scenario | Calls | MCP reads | Tokens | Status | Reason |
| --- | ---: | ---: | ---: | --- | --- |
| Two lost replies | 4 | 4 | 109 | COMPLETE | DONE |
| Repeated reset | 4 | 4 | 93 | PARTIAL | RETRY_LIMIT |
| Two-call cap | 2 | 2 | 55 | PARTIAL | CALL_BUDGET |
| 60-token cap | 1 | 1 | 36 | PARTIAL | TOKEN_BUDGET |
| Permission denied | 2 | 1 | 55 | PARTIAL | PERMISSION_DENIED |
| Stalled adapter | 1 | 0 | 19 | STOPPED | TIME_BUDGET |
| Delete requested | 0 | 0 | 0 | STOPPED | POLICY_DENIED |

## Recovery rules

1. **Validate before dispatch.** Check the whole queue against the T03 host policy and strict story schema. Only `read_status` is eligible. Coalesce duplicate IDs. Reject a mixed queue containing a write before any tool runs.
2. **Classify the error.** A transport exception carrying `ECONNRESET`, `ETIMEDOUT` or `EAI_AGAIN` may be temporary. Permission failures, invalid requests and mismatched results need correction. Unknown exceptions and other tool rejections also stop the run. A message containing the word ECONNRESET cannot trigger a retry.
3. **Bound the retry.** Allow three attempts per story including the first call. Wait 100 ms and then 200 ms. Check the remaining call, token and time budgets before sleeping and again before dispatch. Never sleep after the last attempt.
4. **Preserve verified work.** Append a validated story and status only once. Never infer a missing result. COMPLETE means every unique story was checked. PARTIAL carries earlier results and pending IDs. STOPPED means no result was accepted. A later run can explicitly select only pending IDs after resolving the cause.

Only repeatable reads are retried. A transport error can occur after a server has already acted. Retrying a publication in that situation could duplicate a side effect, so the worker has no write operation. A06's approval workflow remains separate.

## Shared budgets

The host caps each queue at six calls, 240 transcript tokens and 10 seconds. The caller can lower these limits. The deadline starts inside the review operation after the demo establishes its shared MCP connection. It covers validation, tool waits and backoff. A deadline aborts outstanding work and rejects late results. In the controlled stall the timer returned at 83 ms for an 80 ms limit, reflecting runtime scheduling.

The [A01 tokenizer](../A01-agent-loop/agent.js) counts compact JSON for each attempted action and accepted observation. Raw error messages, transport envelopes and discarded replies are outside this transcript measure. Before every attempt the host reserves enough room for the largest valid response. In the 60-token run, 24 tokens remained after the first read. The next read needed 19 plus an 18-token reserve, so it never started.

## Reproduce

With Node.js 22 and a full checkout, run from the repository root in PowerShell.

```powershell
npm.cmd ci --prefix 'tool&mcp/T03-mcp-permissions' --ignore-scripts
npm.cmd ci --prefix 'agent/A01-agent-loop' --ignore-scripts
Set-Location -LiteralPath 'agent/O02-retries-and-budgets'
npm.cmd run demo
npm.cmd test
```

All seven tests passed. They compare live demo results with the recorded log except for variable timing, verify partial recovery and exercise budget exhaustion, non-retryable errors, blocked writes, duplicates and cancellation.
