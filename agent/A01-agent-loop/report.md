# A01 Agent loop

**Goal** — Find the first saved assessment marked `review_required` in a three-story QA queue. Stop as soon as the goal is met or a budget prevents further work.

[Agent loop](agent.js) · [MCP adapter](mcp.js) · [Recorded runs](runs.json) · [Tests](agent.test.js)

## What changed when the budget changed

The first report returned `corrected_preview`. The second returned `clean`. The third report needed human review. Keeping the same queue and changing only the turn cap demonstrates why an incomplete search must be reported separately from a completed search with no match.

| Run | Turn cap | Token cap | Deadline | Turns used | Tokens used | Elapsed | Stop reason |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| short | 2 | 300 | 10,000 ms | 2 | 108 | 376 ms | `TURN_LIMIT` |
| complete | 3 | 300 | 10,000 ms | 3 | 144 | 373 ms | `MATCH_FOUND` on US-OPP-008.1 |
| tight | 3 | 100 | 10,000 ms | 1 | 73 | 358 ms | `TOKEN_LIMIT` |
| simulated-stall | 3 | 300 | 100 ms | 1 | 55 | 116 ms | `TIME_LIMIT` |

The first three runs used the [T03 MCP server](../../tool%26mcp/T03-mcp-permissions/server.js) over stdio. The fourth used a deliberately stalled adapter to exercise cancellation. The Windows timer fired 16 ms late. No late observation entered the agent state. The deadline limits accepted work, with timer scheduling and process cleanup subject to runtime delays.

## Decision loop

1. **Observe.** Validate the target and story IDs against the supported statuses and T03 scope. Keep the original order and remove duplicates.
2. **Decide.** An offline, deterministic planner checks accepted observations for a match. Otherwise it selects the first unseen story. A fully inspected queue ends the search.
3. **Check limits and call.** Verify remaining turns, the T03 host permission and token capacity. Dispatch only `read_status`. The SDK discovers the tool on the first turn. No reason disclosure, approval or write is needed.
4. **Evaluate.** Accept only the requested ID and a known status. Discard other fields. A match on the last allowed turn succeeds. After a miss the planner decides whether the queue is exhausted or another call is possible.

The loop uses a fixed policy and requires no model API or credentials. It reuses T01 input validation, T02 transport, T03 permissions and the P03 separation of tool data from instructions.

## How the limits work

- **Turns.** Charge one turn before invoking the adapter, including failed or cancelled attempts. Discovery and shutdown are transport operations. They do not create extra reasoning turns.
- **Tokens.** Count the compact JSON of the normalized goal, each action and each accepted observation separately with the local `o200k_base` tokenizer. This measures the agent's working transcript. It excludes MCP envelopes, diagnostic events and provider billing. Before dispatch reserve the largest possible valid reply for that ID. Charge only the actual reply. In the tight run, 27 tokens remained after the first observation. The next action needed 19 plus a reserve of 18, so it was blocked.
- **Time.** One monotonic deadline covers the whole loop, including connection and discovery. A timer aborts pending SDK requests and races the adapter. The loop checks elapsed time again before accepting a reply. Cleanup runs after the loop records its stop time.

## Stop reasons

| Reason | Handling |
| --- | --- |
| `MATCH_FOUND` | Return the matching story immediately. |
| `NO_MATCH` | Every distinct story was inspected. Return no match. |
| `TURN_LIMIT` | Preserve partial observations. Do not start another turn. |
| `TOKEN_LIMIT` | Refuse an oversized goal or block a call that cannot fit with its response. |
| `TIME_LIMIT` | Cancel pending work and discard unaccepted results. |
| `INVALID_LIMITS` | Reject invalid budgets before connecting. |
| `INVALID_TASK` | Reject an unsupported target, empty queue or out-of-scope ID. |
| `PERMISSION_DENIED` | Stop on host or server refusal without retrying. |
| `TOOL_ERROR` | Report a transport or tool failure without copying raw error text into the trace. |
| `INVALID_OBSERVATION` | Reject missing, mismatched or unrecognized results and stop. |

## Reproduce

Use Node.js 22 and a full repository checkout. Run from the root in PowerShell.

```powershell
npm.cmd ci --prefix 'tool&mcp/T03-mcp-permissions' --ignore-scripts
Set-Location -LiteralPath 'agent/A01-agent-loop'
npm.cmd ci --ignore-scripts
npm.cmd run demo
npm.cmd test
```

The [demo](demo.js) prints fresh JSON and exits with a failure code if a stop reason differs from the expected one or cancellation fails. The checked-in trace stays unchanged. All seven tests passed. The live replay compares each MCP event, action, observation and token count with the saved runs while allowing elapsed time to vary. Separate tests cover all stop reasons, including a tool that never settles and an exact token boundary.
