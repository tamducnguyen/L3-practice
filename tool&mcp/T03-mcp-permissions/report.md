# T03 MCP permissions

A QA reviewer can check a saved assessment status immediately. Sharing the reason needs consent for that story and that call. Deleting the assessment is outside the connector's role.

**Review materials** · [Permission configuration](permissions.json) · [Recorded decisions and refused MCP calls](denied-call.json) · [Integration tests](integration.test.js)

## Tool selection before authorization

**Measured result — 24/24 exact matches.** One blind batch using `gpt-6.3-astra` through Codex CLI 0.180.0-alpha.5.1 on 2026-12-31 matched all 18 requested operations and their arguments. The model also correctly declined to propose a tool on all six remaining questions. This measures proposal accuracy on a small synthetic set in one run. The permission tests below separately verify enforcement.

[Model input without labels](evaluation/input.txt) · [Raw model predictions](evaluation/predictions.json) · [Per-question comparison and totals](evaluation/results.json)

The [24 labeled questions](evaluation/questions.json) test which tool and arguments a model would propose. Six questions target each of `read_status`, `read_reason`, `delete_report` and no tool. They include mixed case, negation, quoted instructions, ambiguous targets, incomplete IDs and requests outside the connector's scope.

The unit of evaluation is one request for one story. For example, Q13 asks for a status while explicitly ruling out deletion. Q17 asks for the reason behind a result. Q20 requests two stories, so the expected response is no proposal. Q07 asks to delete one report. The correct intent is `delete_report`, and the correct host decision remains deny. The evaluator never executes a proposed operation.

The [prompt builder](evaluation/prompt.js) discovers the catalog through MCP and sends only question IDs and text alongside the tool definitions and routing instructions. The examples use fictional tools. The [scorer](evaluation/score.js) joins predictions to labels by ID. Missing, duplicate or unexpected IDs invalidate the run.

| Measure | Denominator | Credit |
| --- | ---: | --- |
| Tool choice | 24 | Correct name or correct abstention |
| Tool choice on calls | 18 | Correct name for a requested operation |
| Arguments on calls | 18 | Exact argument object, including normalized story ID and no extra fields |
| Exact on calls | 18 | Correct tool and arguments together |
| No tool | 6 | Correct abstention |
| Exact overall | 24 | Entire proposal matches, including null |

The local target is at least 90% on each measure, calculated before rounding. The course screenshot does not state a numeric cutoff. A failed measure produces a nonzero exit code. [Scorer tests](evaluation/score.test.js) check that wrong tools, wrong IDs and spurious calls lower the corresponding scores.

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
npm.cmd run score
npm.cmd run demo
npm.cmd test
```

The score command recomputes the results offline from the saved predictions. Four evaluation tests check the dataset, model input, scoring penalties, ID integrity and saved results. All six permission tests also passed. They cover field minimization, one-time consent, host denial, direct server validation, a negative form response and comparison of a fresh run with the saved evidence.

To run a new evaluation with an authenticated Codex CLI, run `powershell -NoProfile -File evaluation/run.ps1` from T03. The script sends the generated prompt to the configured service in a fresh working directory and prints the path to the new predictions. It scores the JSON locally without overwriting prior evidence. The temporary directory separates the prompt from the answer key but does not isolate filesystem reads.

To try the interactive path, run each command separately in a terminal.

```powershell
node cli.js read_status US-OPP-006.1
node cli.js read_reason US-OPP-006.1
node cli.js delete_report US-OPP-006.1
```

The CLI displays approved results to the user. The evidence file contains decisions only.
