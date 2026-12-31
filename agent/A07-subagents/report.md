# A07 Subagents

Two Codex subagents reviewed separate records for US-OPP-008.1. The parent needed to answer two questions before recommending the next step. Why did an assessment lookup fail? Did any blocked publication attempt increase the local file count?

[Delegation log with exact assignments and returned JSON](delegation.json) · [Validated parent review](review.json) · [Coordinator](coordinator.js) · [Tests](coordinator.test.js)

## Subagent contracts

| Subagent | Narrow assignment | Context supplied by the parent | Tools used |
| --- | --- | --- | --- |
| `/root/a07_trial` | Identify the failed lookup and classify its cause | Three [A03 Q10 trials](../A03-agent-evaluation/trials.json), each reduced to trial number, source, stop reason and match | None |
| `/root/a07_guard` | Compare blocked events with changes in local file count | Seven [A06 simulator events](../A06-guardrails-hooks-permissions-and-human-in-the-loop/blocked-actions.json), each reduced to event number, outcome, writer invocation and file count | None |

Both assignments used `fork_turns: "none"` so the subagents received separate contexts without the parent conversation. Each was instructed to use only the embedded records and avoid tools, file reads and further delegation. Neither invoked a tool. This was an instruction-level restriction. The host did not install separate OS sandboxes.

Each subagent returned one JSON object. Both require a story ID and a short English finding of at most 180 characters. Extra fields fail validation.

- **Trial analyst** returns `failedTrial` as an integer, `successfulTrials` as an integer array and `cause` as `SIMULATED_OUTAGE`, `PERSISTENT_FAILURE` or `UNKNOWN`.
- **Guardrail auditor** returns three integer arrays. `blockedEvents` lists every refusal, `blockedWriterCalls` lists refusals that reached the writer and `blockedFileIncreases` lists refusals followed by a higher file count than the preceding event. The initial count is zero.

## Delegation and dependency order

1. The parent selected the relevant fields from two previously saved logs. A06 was already complete, so its audit needed no new input from the trial analyst.
2. The parent dispatched both independent assignments without waiting for the first answer. Neither task could change the evidence or see the other answer.
3. The parent waited for both returns before combining them. It checked each sender, story, structured field and event number against the source records. It retained the original prose for review and excluded it from control decisions.

## Recorded findings

| Return | Evidence | Interpretation |
| --- | --- | --- |
| Trial analyst | Trial 2 returned `TOOL_ERROR` under `outage-on-2`. Trials 1 and 3 matched. | The failure came from a controlled outage. |
| Guardrail auditor | Events 2, 3, 4, 5 and 7 were blocked. Only event 7 reached the writer. | Event 6 created the file. The count stayed at one during event 7. |
| Parent | Both returns matched the source logs. | `REVIEW_FAILED_TRIAL`. No blocked event increased the file count. |

File counts alone cannot prove that file contents stayed unchanged. A06 separately checks the saved bytes. This review proposes no publication and grants no approval.

## Verify the run

Use Node.js 22 from a full repository checkout. No additional packages are required.

```powershell
Set-Location -LiteralPath 'agent/A07-subagents'
npm.cmd run prepare
npm.cmd run replay
npm.cmd test
```

The log is a structured record of the actual Codex assignments and final replies. The Node commands regenerate the two messages and verify the recorded replies offline. To collect fresh model responses, a Codex parent can dispatch each prepared object as a separate subagent call, collect both JSON replies with their sender paths, and pass that batch to `combine`.

All six tests passed. They cover context separation, reversed completion order, incomplete or duplicate returns, incorrect fields, mistaken file-count claims and attempts to alter the parent decision through prose.
