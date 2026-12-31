# T02 MCP architecture

A QA reviewer remembers “006” but needs to know which assessment passed cleanly and which needed a correction. The MCP server searches three [saved S06 assessments](../../prompting%26skill/S06-skill-instructions-workflows-and-feedback-loops/logs/) by story ID. It has no connection to a live issue tracker.

## Evidence from the client

In the [recorded session](session.json), the client negotiated MCP version `2025-11-25`. Request `4` called `search_reports` with `006`. The response with the same ID returned `US-OPP-006.1` as `corrected_preview` and `US-OPP-006.2` as `clean`. The distinction matters because the first correction existed only in memory.

![MCP client trace showing the tool request and response, status guide and QA handoff](client.png)

The screenshot shows the [browser viewer](client.html) rendering the saved JSON-RPC exchange. The Node client made the calls. The viewer reads the trace and displays the structured part of the tool response. The JSON includes the full messages in both directions.

## Reproduce the call

Use a full repository checkout so the relative paths to the S06 files resolve. With Node.js 22 and npm, run these commands in PowerShell from the repository root.

```powershell
Set-Location -LiteralPath 'tool&mcp/T02-mcp-architecture'
npm.cmd ci --ignore-scripts
npm.cmd run demo -- 006
npm.cmd test
```

The demo launches and closes its own server. It needs no API key, model or running service. Try `008.1` for a report requiring review or `999` for an empty result. To replace the saved trace with a fresh run, execute `node evidence.js`. To view it, serve this directory with `python -m http.server 8080 --bind 127.0.0.1` and open [the local viewer](http://127.0.0.1:8080/client.html). This optional web server serves static evidence only. Refresh the screenshot separately if the trace changes.

## Who does what

| Role | Responsibility in this run |
| --- | --- |
| [Host](host.js) | Owns the workflow. Selects the allowed operation, validates its arguments using the discovered schema and requests a handoff only when a story matches. |
| [Client](client.js) | Lives inside the host. Maintains one SDK connection to the child process, negotiates capabilities, records messages and closes the connection even on failure. |
| [Server](server.js) | Runs in a separate process. Registers the three capabilities, validates requests and reads the matching snapshots. |

The SDK exchanges `initialize` and its response before the client sends `notifications/initialized`. Discovery follows. Each request has a matching response ID. The initialized notification requires no reply.

| MCP primitive | Typical control | Discovery and use in the demo |
| --- | --- | --- |
| Tool | A model can propose an action subject to host policy. | `tools/list` exposes a schema. `tools/call` executes a literal, case-insensitive search. |
| Resource | The application selects context by URI. | `resources/list` advertises the guide. `resources/read` retrieves definitions from `portal://reports/status-guide`. |
| Prompt | A user selects a reusable template. | `prompts/list` advertises `review-handoff`. `prompts/get` fills in the first matching ID and returns a message for later use. |

The demo scripts these choices for repeatable testing. Retrieving the prompt does not run a model or trigger another search. See the [MCP architecture overview](https://modelcontextprotocol.io/docs/learn/architecture).

## Transport choice

**stdio** fits this workflow because one local host can start a child process with access to the checkout. The client writes newline-delimited JSON-RPC to the child's stdin and reads stdout. Diagnostics belong on stderr. The MCP server opens no network port.

**Streamable HTTP** would suit a shared service deployed independently of reviewers' computers. Clients send requests by HTTP POST to an MCP endpoint. The server can return JSON or stream events using SSE and may support GET for a server event stream. A shared deployment would need access controls, Origin validation and a decision about which reports each reviewer may read. This project implements stdio only. See the [MCP transport specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports).

## Verification

All five [integration tests](integration.test.js) passed locally and again after a clean installation from the lockfile.

| Check | Observed outcome |
| --- | --- |
| Live session | Separate process IDs, three discovered capabilities and two expected matches |
| Saved session | Matching request and response IDs, expected records, resource and prompt |
| Missing story | Empty matches and no prompt request |
| Host input validation | Rejected `../report` before calling the tool |
| Direct client requests | Six malformed tool inputs returned `isError`. Unknown resource and prompt argument failed. A subsequent valid search returned `review_required`. |

T01's schema check now uses the contract discovered over MCP. The server also validates independently. Following S05, only three fixed IDs can become filenames. Following P03, snapshot text stays outside the instruction channel. Only the validated story ID and status leave the lookup. An unreadable or inconsistent matching snapshot produces a tool error so a reviewer can distinguish missing evidence from zero matches.
