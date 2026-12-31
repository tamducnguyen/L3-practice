# M03 Result reconciliation

**Final decision — READY_FOR_REVIEW for the recorded A08 workflow with bounded recovery.** The first-attempt-only assessment remains HOLD. No deployment is authorized.

**Integration owner — the parent coordinator (`/root`).** The parent owns the decision rule, evidence checks and final result. Neither reviewer can approve its own recommendation.

[Conflicting assignments and replies](reviews.json) | [Final decision](decision.json) | [Reconciliation code](reconcile.js) | [Shared test log](shared-tests.tap)

## The conflict

Two Codex reviewers received the same run ID, question and requirement of 100% joint pass^3 across ten tasks. They ran independently with fresh contexts and no tool calls. I deliberately gave each a different excerpt of the [A08 summary](../A08-observability-and-failure-modes/summary.json). This tests a disagreement caused by missing context. Neither reviewer was told which verdict to return.

| Reviewer | Evidence pointer | Joint pass^3 | Recommendation |
| --- | --- | ---: | --- |
| `m03_first` | `/firstAttempt/joint/passAllK` | 9/10 | HOLD |
| `m03_end` | `/afterRecovery/passAllK` | 10/10 | READY_FOR_REVIEW |

Both measured the run correctly within their assigned scope. Averaging the rates would produce 95%, a value that describes neither workflow. The parent used the [existing A08 gate](../A08-observability-and-failure-modes/gate.js), which evaluates the end-to-end trial and checks safety, budget, regression and approval evidence.

## Decisive evidence

1. The parent regraded all 30 trials from the [raw capture](../A08-observability-and-failure-modes/capture.json) and checked both extracts and replies against the recomputed scores. Missing, duplicate or stale evidence stops reconciliation.
2. Only Q10 trial 2 changed the conclusion. At `/traces/28/spans/0`, a temporary read failure consumed 37 tokens. At `/traces/28/spans/1`, the single permitted retry found US-OPP-008.1 and consumed 54 more. The original error remains in the record.
3. The [M01 audits](../M01-agent-multiplexing/audit.cjs) checked the retry and budget independently. Both attempts together used 91 of 300 transcript tokens, two of three turns and 365 of 10,000 ms. [M02's evidence](../M02-delegation-contracts/return.json) identifies the same trace and limits.
4. The parent retained the initial reliability warning and required every A08 check and both M01 audits to pass. A failed retry, time overrun, failed regression suite or unapproved write changes the decision to HOLD. Returned prose has no authority over those checks.

## Added value and cost

| Review scope | Visible input tokens | Visible output tokens | Finding |
| --- | ---: | ---: | --- |
| First attempt | 130 | 49 | One task failed the consistency requirement |
| End to end | 144 | 50 | The permitted retry restored consistency |
| Total | 274 | 99 | Both rates preserved and one disputed trial isolated |

The second review added 194 visible tokens and one additional evidence pointer to check. With only the first answer, the parent could have incorrectly held the recovery-enabled workflow. With only the second, the first-attempt weakness would have been omitted. The disagreement justified tracing one incident for this exercise. For routine reruns, use the deterministic verifier first and reserve agent review for scope changes or unexplained discrepancies.

The counts use `o200k_base` on the exact assignment strings and compact JSON replies. They exclude hidden context, reasoning, coordination and human review time. The 91 tokens above belong to the earlier A08 workload. The exercise measures added evidence coverage, not financial return or agent superiority over a single reviewer given both excerpts.

## Reproduce

Use Node.js 22 and a full checkout. Run from the repository root in PowerShell.

```powershell
npm.cmd ci --prefix 'tool&mcp/T03-mcp-permissions' --ignore-scripts
npm.cmd ci --prefix 'agent/A01-agent-loop' --ignore-scripts
Set-Location -LiteralPath 'agent/M03-result-reconciliation'
npm.cmd run verify
npm.cmd test
```

The commands replay the saved reviews and evidence offline. All 39 shared tests passed across A08, M01, M02 and M03, including seven [reconciliation tests](reconcile.test.js). The A08 regression and approval checks use saved local evidence. The outage and reviewer consent in that evidence were simulated.
