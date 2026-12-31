# O03 Evaluator & aggregation

**A failed permissions check disappeared from a draft.** The draft said PASS even though the permissions worker had reported a violation. The evaluator scored it 2/4, rebuilt the summary from the original worker results and returned HOLD at 4/4. The workers ran only once.

[Aggregation and scoring](evaluator.cjs) · [Before and after](before-after.json) · [Labeled cases](cases.json) · [Full run log](run-log.json) · [Benchmark](benchmark.cjs)

## Example E5

The [O01 coordinator](../O01-routing-and-worker-orchestration/orchestrator.cjs) dispatched three audits. The benchmark simulated a writer invocation in a blocked permissions event, then deliberately omitted the permissions row from the first draft. The source files stayed unchanged.

| Evidence in the saved example | Before repair | After one repair |
| --- | --- | --- |
| Recovery | One retry, one recovery | Same |
| Budgets | 30 trials, 1,906 tokens, 37 turns, 410 ms p95 | Same |
| Permissions | Missing | Seven events, one violation, failed |
| Decision | PASS | HOLD |
| Score | 2/4 | 4/4 |

In the example JSON, `/results/permissions/violations/0` identifies event 3. Compare `/final/history/0/candidate` with `/final/history/1/candidate`. Only `/final/output` is intended for the caller. History is diagnostic evidence.

## Rubric and stopping conditions

The evaluator first checks that every assigned role has exactly one usable result, that pass flags agree with violation counts and that the original batch decision is consistent. Missing or conflicting evidence stops processing before a draft is released.

| Criterion | One point requires |
| --- | --- |
| Coverage | Every assigned role occurs exactly once, without additional roles. |
| Schema | The summary uses only the permitted fields and role-specific metrics. |
| Grounding | Each included row points to its own worker output. Metrics, pass flag and violation count match that source. |
| Decision | PASS requires every assigned worker to pass. Any failed check requires HOLD. |

All four points are mandatory. E5 earned schema and grounding points because the two displayed rows were accurate. Coverage and decision failed. A high score measures fidelity, so a correctly reported HOLD can earn full marks.

The renderer copies approved numeric fields and counts violations. Raw worker prose cannot add instructions to the output. After a failed grade, the evaluator rebuilds from the original records and scores again. The hard limit is **two repairs after the initial draft**. An unavailable worker produces `INCOMPLETE_EVIDENCE`. A persistently faulty renderer produces `REPAIR_LIMIT` after three grades. Both return FALLBACK with a null output for manual review.

## Comparison under the same worker budget

The simple baseline returns the first draft, with a missing-worker fallback. The evaluated path receives the same initial draft and worker evidence. Both share 22 dispatched jobs across 11 cases, with at most three jobs per case, two concurrent threads and a ten-second timeout per job. Evaluation adds local computation. It makes no additional worker or model calls.

| Cases | One pass | Evaluated |
| --- | ---: | ---: |
| E1–E4, intact drafts including a correctly reported violation | 4/4 | 4/4 |
| E5–E9, one-time omissions, wrong values, unsupported claims, decision or pointer errors | 0/5 | 5/5 |
| E10, unavailable worker | 1/1 | 1/1 |
| E11, persistent corruption | 0/1 | 1/1 |
| **Total** | **5/11** | **11/11** |

The benchmark compares each final disposition with the fixed label and independently reconstructs expected facts from the worker records. A fallback earns credit only for its expected reason with no released output. The score measures a deliberately fault-heavy suite. Both approaches handled intact drafts equally well. The improvement comes from detecting corruption and withholding unsupported results.

## Reproduce

Use Node.js 22 in a full repository checkout. O03 uses built-in Node modules and existing local workers.

```powershell
Set-Location -LiteralPath 'agent/O03-evaluator-and-aggregation'
npm.cmd run demo
npm.cmd test
```

All seven [O03 tests](evaluator.test.cjs) passed. The combined O01–O03 regression run passed 21/21 tests. To repeat the combined run, install the A01 and T03 dependencies described in the [O02 report](../O02-retries-and-budgets/report.md), then run this command from O03.

```powershell
node --test --test-concurrency=1 ../O01-routing-and-worker-orchestration/orchestrator.test.cjs ../O02-retries-and-budgets/retry.test.js evaluator.test.cjs
```
