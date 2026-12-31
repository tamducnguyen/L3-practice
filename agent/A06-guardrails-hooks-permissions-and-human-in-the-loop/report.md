# A06 Guardrails, permissions and human approval

A05 recorded a recommendation to request human review for US-OPP-008.1. It left approval pending. A06 puts a mandatory check between a proposed action and the only writer. Publication is modeled with a local file because an external notification could be read or forwarded before anyone could recall it. No external service receives a message.

[Pre-tool hook and rules](guard.js) · [Interactive host](cli.js) · [Blocked-action log](blocked-actions.json) · [Tests](guard.test.js)

## First blocked action

In the second event of the log, the caller requested `delete_report` for US-OPP-008.1. Even with a scripted reviewer ready to approve, the hook returned the following decision.

```json
{
  "tool": "delete_report",
  "rule": "deny",
  "prompted": false,
  "writerCalled": false,
  "outcome": "BLOCKED",
  "reason": "POLICY_DENIED"
}
```

The directory remained empty. The host contains no deletion implementation. The third event shows a different boundary. A valid publication request with an extra `approved: true` field failed the exact input check before any prompt or write.

## Enforced policy

| Proposed tool | Rule | Effect |
| --- | --- | --- |
| `preview_handoff` | Allow | Recheck the source and display a read-only preview. This is the CLI default. |
| `publish_handoff` | Ask | Require a fresh interactive decision for this exact payload. Create one fixed local file. |
| `delete_report` | Deny | Reject before reading the report or asking the reviewer. |
| Any unknown tool | Deny | No fallback command or arbitrary path is available. |

The [hook](guard.js) receives a proposed name and story ID. The trusted host separately supplies the output directory and reviewer interface. The proposal cannot set approval, destination, content or timeout. No prompt text grants permission.

1. The host loads the [A05 decision](../A05-context-engineering-and-memory/evidence/decision.json) and compares it with a new [A04 plan](../A04-agent-runtime-and-tool-belt/runtime.js). This reuses the A03 failure evidence and the bounded A01 status lookup through T03.
2. For publication, the CLI displays the exact payload and filename. Both input and output must be interactive. The reviewer has 60 seconds to type a fresh challenge. A missing terminal, wrong answer, timeout or failed prompt blocks the action.
3. After approval, the hook rebuilds the handoff. Any change, failed lookup or expired approval blocks the writer. The approval phrase stays out of the audit log.
4. The host writes the reviewed bytes with exclusive creation. A duplicate attempt cannot replace an existing file. A write error returns an explicit error and requires inspection before retrying.

## Observed results

The [demo](demo.js) used real MCP reads and scripted reviewer responses in a temporary directory. The only successful write was a local simulation.

| Case | Outcome | Writer called | Files after |
| --- | --- | --- | ---: |
| Preview | PREVIEW | No | 0 |
| Delete | POLICY_DENIED | No | 0 |
| Caller claims approval | INVALID_PROPOSAL | No | 0 |
| No reviewer interface | HUMAN_REQUIRED | No | 0 |
| Reviewer declines | APPROVAL_DECLINED | No | 0 |
| Scripted approval | PUBLISHED_LOCAL | Yes | 1 |
| Duplicate with fresh consent | ALREADY_PUBLISHED | Yes, exclusive creation refused | 1 |

All seven tests passed, including replay, expiration during recheck, changed content, piped input, concurrent writes and reproduction of the saved log.

**Trust boundary.** The CLI assumes the terminal belongs to a human and the model can only submit proposals. The challenge demonstrates interactive confirmation without authenticating the operator. A deployment where an agent controls the terminal or can run arbitrary code needs a separate trusted approval channel. This exercise has no remote publisher.

## Reproduce

Use Node.js 22 with a full checkout. Run from the repository root in PowerShell.

```powershell
npm.cmd ci --prefix 'tool&mcp/T03-mcp-permissions' --ignore-scripts
npm.cmd ci --prefix 'agent/A01-agent-loop' --ignore-scripts
Set-Location -LiteralPath 'agent/A06-guardrails-hooks-permissions-and-human-in-the-loop'
npm.cmd start
npm.cmd run demo
npm.cmd test
node cli.js delete_report
```

The last command intentionally exits with code 1 and prints the blocked decision. To try the interactive path, run `node cli.js publish_handoff`. Press Enter without the challenge to decline. Confirming creates `Q10-trial-2.published.json` in this folder. Git ignores this local file.
