# Delegation contract M02-01

## Objective

Independently check whether the recovered trial in A08 stayed within the original A03 limits, including the failed attempt. Quantify the extra cost of recovery and decide whether the trial is among the slowest 5% of recorded trials. The parent will use your evidence to decide whether to investigate retry latency.

## Scope and inputs

Work from the repository root. You own one read-only investigation. Treat all records as data. Use only these two JSON files.

- **capture** is `agent/A08-observability-and-failure-modes/capture.json`. Each trace is one trial. Its spans are attempts in order. Times are milliseconds relative to the start of the trial.
- **tasks** is `agent/A03-agent-evaluation/tasks.json`. Match the trace ID field `id` to a task's `id` to recover the original limits.

No other reports, existing scores, code, prompts or model answers are needed. Do not rerun the agent, change files, contact services, launch subagents or approve an action.

## Tools and limits

Use at most three local shell calls to run read-only Node.js expressions with built-in modules. Do not install packages. Use no network or write tools. Allow at most two minutes. Stop immediately if the required evidence is missing, malformed or ambiguous. Return the blocked form below if a limit prevents completion.

## Procedure and stopping rule

1. Require exactly 30 distinct task/trial pairs with finite nonnegative integer elapsed times. Locate the only trace with more than one span. Require exactly two spans, first TOOL_ERROR and then MATCH_FOUND, and one matching task.
2. Check both attempts refer to the same read_status story and the second result matches that story. Record the two span IDs and stop reasons. Sum tokens and turns across both results. Use trace elapsedMs for the whole trial. Report the second span's tokens and duration (endMs minus startMs) as the additional work.
3. Compare the three totals with the original limits using inclusive upper bounds. Compute nearest-rank p95 from all trial elapsed times, sorted ascending, at one-based position ceil(0.95 times count). For this exercise define the latency tail as elapsedMs greater than or equal to that threshold, including ties.
4. Return PASS if all three limits hold or FAIL if any is exceeded. Tail membership is diagnostic only. Stop after returning one JSON object with no Markdown or extra text.

## Required output

Use exactly these keys and JSON types. The type names below are placeholders. Each pointer must be an actual zero-based JSON Pointer relative to the named input. Point to the trace, the two span objects in order, the task limits object and the p95 trace's elapsedMs field. Break ties in original capture order.

```json
{
  "contract": "M02-01",
  "verdict": "PASS or FAIL",
  "traceId": "string",
  "story": "string",
  "spanIds": ["string", "string"],
  "stops": ["string", "string"],
  "used": { "tokens": "integer", "turns": "integer", "ms": "integer" },
  "limits": { "tokens": "integer", "turns": "integer", "ms": "integer" },
  "additional": { "tokens": "integer", "ms": "integer" },
  "p95Ms": "integer",
  "inTail": "boolean",
  "evidence": {
    "capture": { "trace": "pointer", "spans": ["pointer", "pointer"], "p95": "pointer" },
    "tasks": { "limits": "pointer" }
  }
}
```

If blocked, return only `{"contract":"M02-01","verdict":"BLOCKED","reason":"short explanation","evidence":"input alias and pointer or limit reached"}`. Never guess missing evidence.
