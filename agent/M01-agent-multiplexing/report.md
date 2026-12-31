# M01 Agent multiplexing

Two Codex sessions independently audited the [A08 capture](../A08-observability-and-failure-modes/capture.json). One checked whether the agent retried safely. The other checked whether every trial stayed within its original budget. The combined decision requires both checks to pass.

[Session log](sessions.json) | [Merged result](merged-result.json) | [Integration tests](audit.test.cjs)

## Parallel sessions

Both sessions started from [e28e82c](https://github.com/tamducnguyen/L3-practice/commit/e28e82c31a521d3987f66df88c2a58203972eae6). Each had a separate Git worktree and a fresh conversation with no inherited turns. Neither session needed the other's output. Both read the same immutable capture.

| Session and branch | Worktree | Exclusive files | Session tests |
| --- | --- | --- | ---: |
| [Recovery audit](https://github.com/tamducnguyen/L3-practice/tree/m01/recovery/agent/M01-agent-multiplexing) | recovery | `recovery.cjs`, `recovery.test.cjs` | 13/13 |
| [Budget audit](https://github.com/tamducnguyen/L3-practice/tree/m01/budgets/agent/M01-agent-multiplexing) | budgets | `budgets.cjs`, `budgets.test.cjs` | 4/4 |

The agents reported their start and finish times in UTC on 2026-12-31. The recovery session ran from 07:08:20.140 to 07:09:11.383. The budget session ran from 07:08:27.125 to 07:09:26.833. Their work overlapped for approximately 44.26 seconds. The branch diffs share zero paths.

## Integration

The coordinator owned the combined runner, integration tests, evidence and documentation in a third worktree. It merged [recovery](https://github.com/tamducnguyen/L3-practice/commit/74c7c39c443c63f8606914d82458463852479605) and [budgets](https://github.com/tamducnguyen/L3-practice/commit/68c6412a80e1b77d6f16faf82b9fe20baf97ffbd) sequentially with explicit merge commits. Both merges completed without conflicts. The coordinator verified the parent commits and preserved the four session files.

The [combined runner](audit.cjs) first checks that each A03 task has exactly three distinct trials in the A08 capture. It then runs both audits. A missing or duplicate trial invalidates the input. Either audit can hold the result.

| Check | Observed after merging |
| --- | --- |
| Recovery | Q10 trial 2 retried one temporary read failure and recovered the same story. No other trial retried. |
| Budget | 30 trials, 37 turns, 1,906 transcript tokens, 410 ms p95, no violations |
| Combined decision | PASS |
| Tests | 20/20 including three integration tests |

One integration test changes only the elapsed time of the recovered trial to 10,001 ms. The successful read then receives HOLD because the full trial exceeds its 10,000 ms limit. These measurements come from replaying A08 evidence. They measure the recorded assessment workflow. Codex session costs are outside this audit.

## Reproduce

Use Node.js 22 and a full Git checkout containing the merge commits. No dependencies need installation.

```powershell
Set-Location -LiteralPath 'agent/M01-agent-multiplexing'
node verify-branches.cjs
npm.cmd test
npm.cmd run audit
```

The [branch verifier](verify-branches.cjs) checks the common base, changed paths, merge parents and ancestry against local Git history. It calculates the overlap from the session timestamps. The tests and audit also run from a source archive without Git history.
