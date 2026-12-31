# M02 Delegation contracts

**Decision — no escalation for this trial.** The recovered lookup used 91 tokens, two turns and 365 ms including the failed attempt. It stayed within the original limits and finished 45 ms below the recorded p95 threshold.

[Assignment given to the subagent](contract.md) · [Subagent's returned JSON](return.json) · [Parent verifier](verify.cjs) · [Tests](verify.test.cjs)

## Delegation record

M01 checked aggregate recovery and budget measures. This assignment asks whether the cost of one retry warrants investigation. The parent started one Codex subagent, `/root/m02_reviewer`, with `fork_turns: "none"`. The exact dispatch was

> Read agent/M02-delegation-contracts/contract.md from the repository root and complete that contract independently. Return its specified JSON only. The initial contract read is separate from the contract's investigation call limit.

The child received no conversation history or expected answer. The contract specifies the objective, allowed evidence, read-only tools, computation rules, time and call limits, response fields and stopping conditions. The call and time limits were instructions to the child. The parent verified the result separately. The returned JSON is preserved with indentation added for readability.

## Evidence returned

The child identified Q10 trial 2 for US-OPP-008.1. Its evidence uses zero-based JSON Pointers into the [A08 capture](../A08-observability-and-failure-modes/capture.json) and [A03 task list](../A03-agent-evaluation/tasks.json).

| Source | Pointer | Finding |
| --- | --- | --- |
| Capture | `/traces/28/spans/0` | TOOL_ERROR consumed 37 tokens and one turn |
| Capture | `/traces/28/spans/1` | MATCH_FOUND added 54 tokens, one turn and 364 ms |
| Capture | `/traces/28` | Complete trial took 365 ms |
| Tasks | `/9/limits` | Original ceilings were 300 tokens, three turns and 10,000 ms |
| Capture | `/traces/13/elapsedMs` | Rank 29 of 30 was 410 ms |

A retry-only calculation would omit 37 tokens. The parent reconstructed both attempts, checked the story and matched every returned pointer against the original arrays. It used the full trial clock for the budget and the second span's end minus start for the additional duration. These figures describe A08's recorded workflow. They exclude the cost of running the reviewer.

## Verify independently

From the repository root with Node.js 22, run

```powershell
Set-Location -LiteralPath 'agent/M02-delegation-contracts'
npm.cmd run verify
npm.cmd test
```

The verifier checks the saved response offline. It distinguishes a supported FAIL from an unverifiable BLOCKED response. A latency at or above p95 triggers investigation even when the budget passes. All six tests passed, including incorrect evidence pointers, missing costs, mismatched stories, budget boundaries and a p95 tie.
