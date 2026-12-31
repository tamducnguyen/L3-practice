# T03 MCP permissions

A QA reviewer can check a saved assessment status immediately. Sharing the reason needs consent for that story and that call. Deleting the assessment is outside the connector's role.

**Review materials** · [Permission configuration](permissions.json) · [Recorded decisions and refused MCP calls](denied-call.json) · [Integration tests](integration.test.js)

## Permission boundaries

[Policy validation](policy.js) loads the same file independently in the host and server processes. A missing or malformed configuration stops startup. The proposal contains only a tool name and a story ID. It cannot supply a role, change the policy or approve a request.

| Operation | Host | Server | Reason |
| --- | --- | --- | --- |
| `read_status` | Allow | Allow | Routine triage needs only the story ID and status. |
| `read_reason` | Ask | Ask through MCP form elicitation before reading the file | Review details are optional. A fresh decision limits disclosure to one request. |
| `delete_report` | Deny before connecting | Always return `PERMISSION_DENIED` | The assessment is evidence. The refusal endpoint demonstrates enforcement with no deletion code. |
| Unknown operation | Deny by default | No registered handler | New tool names grant no access. |

Only `US-OPP-006.1`, `US-OPP-006.2` and `US-OPP-008.1` are in scope. The server builds paths from approved IDs in the [S06 snapshots](../../prompting%26skill/S06-skill-instructions-workflows-and-feedback-loops/logs/). The test uses `US-OPP-999.1` from `stop-at-limit.json` to verify rejection during input validation.

## Where consent happens

1. The [host](host.js) checks the proposal and its local rule before starting the T02-style stdio connection. It also validates arguments against the discovered schema as in T01.
2. For a reason request, the [server](server.js) asks the client for a decision. The request has crossed the process boundary at this point, so the log shows `sent: true`. The server waits before opening the report.
3. The host checks the question against the requested story. The [interactive CLI](cli.js) accepts only `YES` from a terminal. Missing input, errors and refusals provide no access. The connection closes after one call.
4. The server requires both an accepted form and a Boolean approval. It returns only the requested field and ID. Following P03, the saved reason is data and has no role in authorization.

The local host is trusted to represent the user's choice. A custom client could answer an elicitation itself. This demo does not authenticate remote users or restrict the operating system account. A client cannot enable deletion through the consent channel.

## Evidence

The [demo](demo.js) uses real SDK calls and simulated yes/no callbacks. The two deletion cases use the same story, `US-OPP-006.1`.

| Case | Observed result |
| --- | --- |
| Status lookup | Succeeded without a prompt |
| Reason with approval, then refusal | First succeeded, second returned `CONSENT_REQUIRED` |
| Delete through host | `PERMISSION_DENIED` with `sent: false` |
| Delete through direct SDK client | `tools/call` returned `isError: true` and `PERMISSION_DENIED` |
| Direct reason request without elicitation support | `CONSENT_REQUIRED` |
| Unknown name or extra sensitive field | Both stopped before transmission |

The demo compares the original file bytes before and after the calls. It writes a limited decision log using fixed labels and checked result codes. It excludes raw proposals, report contents, environment variables and SDK error dumps. Each run places a fresh synthetic credential in an unknown operation name and in an unexpected argument. The demo checks that the value is absent before printing. No real credential is needed.

## Reproduce

Use Node.js 22 with a full repository checkout. From the root in PowerShell, run

```powershell
Set-Location -LiteralPath 'tool&mcp/T03-mcp-permissions'
npm.cmd ci --ignore-scripts
npm.cmd run demo
npm.cmd test
```

All six tests passed. They cover field minimization, one-time consent, host denial, direct server validation, a negative form response and comparison of a fresh run with the saved evidence.

To try the interactive path, run each command separately in a terminal.

```powershell
node cli.js read_status US-OPP-006.1
node cli.js read_reason US-OPP-006.1
node cli.js delete_report US-OPP-006.1
```

The CLI displays approved results to the user. The evidence file contains decisions only.
