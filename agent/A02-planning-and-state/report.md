# A02 Planning & state

**Goal** — Check all three portal assessments and list every story requiring human review. The second assessment needs review. Stopping after that step tests whether the next process remembers the finding while finishing the queue.

[Plan](plan.json) · [State at interruption](evidence/interrupted.json) · [Final state](evidence/state.json) · [Run log](evidence/run-log.json)

## What happened on restart

| Worker PID | Loaded progress | MCP reads | Outcome |
| --- | --- | --- | --- |
| 12992 | Empty | S1 · US-OPP-006.1, S2 · US-OPP-008.1 | Saved S2, then terminated with SIGTERM |
| 14992 | S1 and S2 complete | S3 · US-OPP-006.2 | Finished with US-OPP-008.1 still in the review queue |
| 16860 | All steps complete | None | Returned the same queue and left the state unchanged |

The [demo](demo.js) starts a worker in a fresh temporary directory. After the second checkpoint has been flushed and renamed, the worker signals the parent and waits. The parent terminates that worker, waits for exit and saves a copy of the interrupted state. Each subsequent process receives only the working directory. The next step and earlier findings come from disk.

To verify continuity, compare the S2 checkpoint checksum in the log with the interrupted file. The resumed worker loads S1 and S2, reads only S3 and writes the checksum found in the final file. Each attempted read records the action, story, A01 stop reason, turns and tokens.

## How progress is protected

1. The [workflow](workflow.js) validates the ordered plan against T03's allowed story IDs. Each story appears once. A hash binds the checkpoint to the goal, target, step order and limits.
2. The [worker](worker.js) loads `state.json`. Only a missing file starts a new run. A damaged file, changed plan, invalid status or inconsistent sequence stops the run before any tool call.
3. Each pending step invokes the [A01 agent](../A01-agent-loop/agent.js) through its [MCP adapter](../A01-agent-loop/mcp.js). One step allows one turn, 100 transcript tokens and 10 seconds. A match adds a story to the review queue. Both match and no-match finish that step. The overall goal requires checking every story.
4. After a valid result, the worker writes and flushes a temporary file beside the checkpoint, then renames it over `state.json`. The next worker ignores orphan temporary files. A timeout, refusal or invalid reply leaves the last successful checkpoint intact.

**Recovery limits.** Use one worker per directory. A crash after a read but before the checkpoint is committed can repeat that read. This is safe here because the only operation is the read-only T03 status lookup. Completed observations are retained even if the underlying reports later change. Use a fresh directory for a new review. The checksum detects accidental corruption and provides no authentication against someone who can rewrite the files.

## Reproduce

Use a full checkout and Node.js 22. From the repository root in PowerShell, install the dependencies of the two reused checkpoints.

```powershell
npm.cmd ci --prefix 'tool&mcp/T03-mcp-permissions' --ignore-scripts
npm.cmd ci --prefix 'agent/A01-agent-loop' --ignore-scripts
Set-Location -LiteralPath 'agent/A02-planning-and-state'
npm.cmd run demo
npm.cmd test
```

The demo prints a fresh trace with new process IDs. Only `node demo.js --record` replaces the three evidence files. To keep a separate working checkpoint, use `npm.cmd start`. Repeating it resumes from `work/state.json`. To start a separate review, pass a fresh directory with `node worker.js work/review-2`.

All five [tests](workflow.test.js) passed. They reproduce the interruption across processes, verify the retained finding, retry a failed step, reject invalid checkpoints and check recovery when an incomplete temporary file exists.
