# A05 Context engineering & memory

The A04 recovery workflow needs to remember why US-OPP-008.1 was flagged, check its saved status and prepare a review handoff. **The three decision inputs fell from 916 to 196 tokens, a 78.60% reduction.** The same decision function returned identical results at all three steps.

[Token record](evidence/tokens.json) · [Exact before and after inputs](evidence/contexts.json) · [Durable decision](evidence/decision.json) · [Measurement code](measure.js)

## Recorded run

| Step | Before | After | Saved | Reduction |
| --- | ---: | ---: | ---: | ---: |
| Diagnose the failed lookup | 149 | 69 | 80 | 53.69% |
| Verify the finding | 320 | 61 | 259 | 80.94% |
| Prepare the handoff | 447 | 66 | 381 | 85.23% |
| **Total** | **916** | **196** | **720** | **78.60%** |

The baseline sends the current record and every earlier raw record. The compact variant sends only the fields required for the current decision. Both use the same step instruction and the same source observations. The measurement harness keeps both versions for audit. The compact decision receives no history.

The [A01 tokenizer](../A01-agent-loop/agent.js) counts each input as compact JSON using `o200k_base`. The total reduction is 720 divided by 916. The count includes repeated input each time it is supplied. It excludes outputs, file reads, SDK transport and token use internal to the A01 lookup. These are measured input sizes for a deterministic workflow. No model was called or billed. Live timing fields can change the baseline slightly.

## What each step needs

1. **Diagnose.** Select Q10, trial 2 from [A03](../A03-agent-evaluation/trials.json). Retain the trial identity, stop reason, tool name and story argument. Drop elapsed time, budgets and event accounting. The earlier tool error justifies another lookup.
2. **Verify.** Only after identifying the story, invoke the [A04 planner](../A04-agent-runtime-and-tool-belt/runtime.js). Its read-only MCP lookup returns a fresh observation of the saved assessment. Check the requested ID, stop reason, returned ID and status. A previous successful read cannot substitute for a failed recheck.
3. **Handoff.** Save the decision and start a new Node process. The [resume command](resume.js) reads only the decision file for task data. It checks the A04 plan digest locally and leaves both hashes out of the decision input. No trial history, MCP log or previous conversation is required.

## Memory boundary

The saved decision records the failure, the verified status, the story and the proposed action. It retains the evidence hash and plan ID for consistency checks. A digest detects accidental edits but does not authenticate a writer.

The decision was to **request human review**. Approval is still required. Resuming displays a historical decision and cannot create the follow-up. For a new action, A04 must recheck the source and obtain explicit confirmation. The full before-and-after records are evaluation evidence only.

## Reproduce

Use Node.js 22 and a full checkout. From the repository root in PowerShell, run

```powershell
npm.cmd ci --prefix 'tool&mcp/T03-mcp-permissions' --ignore-scripts
npm.cmd ci --prefix 'agent/A01-agent-loop' --ignore-scripts
Set-Location -LiteralPath 'agent/A05-context-engineering-and-memory'
npm.cmd run demo
npm.cmd run resume
npm.cmd test
```

The demo writes fresh evidence to a temporary directory and prints the comparison. Only `node measure.js --record` replaces the checked-in evidence. The resume command can run independently without MCP.

All six [tests](context.test.js) passed. They recount both versions, verify matching decisions, reject stale and injected content, check recovery in a fresh process, reject altered memory and repeat the live lookup.
