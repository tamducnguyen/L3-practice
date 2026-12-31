# A04 Agent runtime & tool belt

**Task** — Prepare a local follow-up for the failed lookup in A03, Q10, trial 2. The agent must verify the saved assessment still requires human review before asking to create a file. The original trial, scores and HOLD decision stay unchanged. No ticket is sent to an external system.

[Runtime configuration](runtime.json) · [Enforcement code](runtime.js) · [CLI](cli.js) · [Recorded demo](run-log.json) · [Tests](runtime.test.js)

## Runtime choice

I chose the existing [A01 bounded loop](../A01-agent-loop/agent.js) with a small Node.js host. The decision depends on one known failed trial and one status value. A fixed sequence makes both the allowed reads and the exact file contents easy to verify.

| Decision factor | Custom loop selected here | General agent harness |
| --- | --- | --- |
| Task variability | One known story and one recovery path | Useful if the agent must choose among many investigations |
| Permissions | Host exposes only the operations below | Would need equivalent tool restrictions and approval hooks |
| Operational cost | Reuses local checks, the MCP server and the existing agent budget | Worth considering when many workflows need shared orchestration and tracing |

The host owns the mode, paths and confirmation. The planner uses a deterministic rule. No language model or API key is required. The one-turn, 100-token, 10-second budget applies to each A01 status recheck. The host performs one recheck per invocation. Human confirmation time is outside that budget.

## Tool list and rationale

| Phase | Tool | Scope and permission | Why it is needed |
| --- | --- | --- | --- |
| Plan, default | `read_failed_trial` | Local read of A03 evidence and the labeled Q10 task | Regrade the failure and bind the proposed action to its source. Only a safe tool failure qualifies. |
| Plan, default | `read_status` | T03 read-only MCP call for US-OPP-008.1 through A01 | Verify the saved status before proposing a follow-up. The review reason would disclose additional information with no benefit here. |
| Execute only | `create_followup` | Create one fixed local JSON file after explicit confirmation | Save the reviewed handoff without granting general file editing or overwriting an existing file. |

The two local operations are fixed host functions. Only `read_status` crosses the MCP boundary. The host allows no generic shell, arbitrary file path, deletion, deployment or external messaging. This is application-level enforcement. The Node process retains the operating system permissions of its user.

## From preview to execution

1. With no arguments the [CLI](cli.js) enters plan mode and prints a preview. Planning has no writer. A missing tool grant, failed lookup or conflicting observation stops the workflow.
2. The preview contains the exact destination name, proposed content and a plan ID derived from both. The content includes a digest of the A03 trial, following the plan binding used in A02.
3. An explicit execute request starts with a fresh read-only planning phase. The host compares the reconstructed ID with the supplied one. A mismatch stops before confirmation. The ID identifies the proposal and grants no permission.
4. The execute phase exposes only the fixed writer. The CLI displays the JSON and requires `CREATE` in an interactive terminal. Piped input, extra flags and missing approval are rejected. The host creates `Q10-trial-2.followup.json` beside the CLI using exclusive creation. A second attempt cannot overwrite it.

## Observed behavior

The [demo](demo.js) used real MCP reads and simulated approval callbacks in a fresh temporary directory. Its successful execution wrote a local test file. The normal working directory remained unchanged.

| Case | Result | Files in demo directory |
| --- | --- | ---: |
| Default plan | PREVIEW | 0 |
| Stale plan ID | STALE_PLAN before confirmation | 0 |
| Declined approval | APPROVAL_REQUIRED | 0 |
| Approved exact preview | CREATED | 1 |
| Repeat execution | ALREADY_EXISTS, original bytes preserved | 1 |

All six tests passed. The suite also tests an unknown mode, supplied paths and approval flags, a conflicting status, a timed-out status read, piped approval and a pre-existing file containing unrelated data.

## Reproduce

Use Node.js 22 and a full repository checkout. From the root in PowerShell, run

```powershell
npm.cmd ci --prefix 'tool&mcp/T03-mcp-permissions' --ignore-scripts
npm.cmd ci --prefix 'agent/A01-agent-loop' --ignore-scripts
Set-Location -LiteralPath 'agent/A04-agent-runtime-and-tool-belt'
npm.cmd start
npm.cmd run demo
npm.cmd test
```

For an optional interactive execution, review the preview and paste its plan ID when prompted.

```powershell
$planId = Read-Host 'Reviewed plan ID'
node cli.js execute $planId
```

Type `CREATE` only to save that preview. Any other answer declines. The saved file is ignored by Git.
