# W01 Prompt chaining & routing

**The workflow rejected a plausible but incorrect HTTP status at the middle step.** The extraction was valid JSON, but the expected result had changed from HTTP 409 to HTTP 200. The workflow returned `STOPPED / INVALID_EXTRACT`, made zero test-generation calls and released no test.

[Workflow and validation](workflow.js) · [Stage prompts](prompts.js) · [Middle-stop log](evidence/middle-stop.json) · [Original API run](evidence/QA-02.json)

## Workflow

The [synthetic tickets](tickets.json) use the reward-claim theme from P01. The model receives one stage at a time. The host owns the branching and validation rules.

| Step | Input and output | Host decision |
| --- | --- | --- |
| 1. Classify | Ticket ID and text become a route and confidence score. Three examples illustrate UI, API and UNKNOWN. | Validate the ID, exact keys, route and score. Unknown or uncertain classifications go to human review. |
| 2. Extract | The original ticket and validated route become Given, When and Then statements. | Each statement must match its source sentence in order. The API route also requires an HTTP method, path and expected status. Any mismatch ends the chain. |
| 3. Generate | Only validated facts go to the selected manual UI or HTTP contract prompt. | Check the output shape and compare the copied facts, request and expected result with the extraction. Release the test only after validation. |

The router uses a local confidence threshold of 0.80. A valid UNKNOWN result, a lower score or a conflict with the HTTP markers yields `HUMAN_REVIEW`. Malformed responses and model errors yield `STOPPED`. Neither branch retries or produces a test. The model's confidence is a routing signal, not a calibrated probability.

## Recorded evidence

| Ticket | Source | Route and result | Calls |
| --- | --- | --- | ---: |
| [QA-01](evidence/QA-01.json) | Live Codex | UI at 0.99. Generated a manual check for an already collected reward. | 3 |
| [QA-02](evidence/QA-02.json) | Live Codex | API at 0.99. Generated a POST contract test expecting HTTP 409. | 3 |
| [QA-03](evidence/QA-03.json) | Live Codex | UNKNOWN at 0.30. Sent to human review. | 1 |
| [QA-02 fault replay](evidence/middle-stop.json) | Controlled edit of the recorded extraction | Invalid expected status. Stopped before generation. | 2 replayed stages |

The live run made seven model calls on synthetic data. The [replay](replay.js) supplies the recorded replies to the same workflow and changes only the middle reply. The original model correctly extracted HTTP 409. The injected error demonstrates that the host independently checks meaning even when the object has all required fields. The log includes each attempted stage, the raw reply and the validation result.

## Scope and checks

The extractor is intentionally narrow. Testable tickets must contain three ordered sentences covering setup, action and expected behavior. More complex requirements need preprocessing or review. The HTTP parser covers simple paths. The generated objects are test specifications. No API request or UI interaction is executed.

The host escapes input delimiters, isolates stage inputs and rejects unexpected fields. The live runner starts a fresh read-only Codex session in a temporary directory for each step, with a 120-second process timeout. Logs contain full prompts and replies. Use synthetic data only.

## Reproduce

With Node.js 22 and a repository checkout, run from the root in PowerShell.

```powershell
Set-Location -LiteralPath 'workflow&rag/W01-prompt-chaining-and-routing'
npm.cmd run demo
npm.cmd test
```

Both commands work offline. All seven [tests](workflow.test.js) passed, including replay of the live transcripts, malformed or altered extractions, uncertain routing, model failure, output validation and input isolation.

For a fresh model run, use `npm.cmd run live` with an authenticated Codex CLI. This sends the synthetic prompts to the configured model service. The [live runner](live.js) writes new transcripts to the ignored `live-results/` folder so the recorded evidence remains reproducible.
