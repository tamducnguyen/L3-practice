---
name: op-portal-task-kickoff
description: Analyze a User Story document against actual implementation in isu-operation-portal-client and generate Markdown reports. Trace Component Description items to APIs, requests, responses and conditional backend logic in Vietnamese; assess original component, BR and AC tables with current behavior and FE/BE ownership in English. Use for implementation assessment, not application fixes or full PR review.
---

# Operation Portal task kickoff

For every requested User Story, create or update these two files next to its source document:

- `[US_NAME]-current-api.md`: backend report, entirely in Vietnamese.
- `[US_NAME]-current-fe.md`: frontend analysis in English; preserve inherited requirement
  text and table columns in their source language.

Use the actual US identifier as US_NAME, not the long exported document title. For example:
`US-OPP-025.3-current-api.md` and `US-OPP-025.3-current-fe.md`.
Generate both files for each US, including when one implementation cannot be verified.
Do not default to a single `api.md`, silently migrate old reports, or regenerate unrelated US files.

Read [backend report instructions](references/current-api-report.md) and
[frontend report instructions](references/current-fe-report.md) before writing the pair.
For the backend report's format, follow the
[user-approved US-OPP-023.1 API example](references/current-api-example.md).
Use its endpoint layout, component-number/response-field mappings and requirement-gap
section; reassess all endpoints, mappings, gaps and evidence for the requested story.
For the frontend report's format, follow the
[user-approved US-OPP-023.1 example](references/current-fe-example.md).
Use its structure and table layout; reassess requirements, API mappings, evidence, ratings
and coverage for the requested story rather than copying its findings.
Assess implementation against the source requirements and actual code. Mockup comparison
and visual similarity ratings are outside this workflow.

## Establish expected behavior and coverage

1. Resolve the supplied story or the US identified in the conversation. Ask for the US only
   when it is genuinely ambiguous. Read its source requirements, not an earlier generated report.
   Read Markdown source directly, including its tables, lists and linked requirement sections.
   If both a document export and a Markdown version exist, use the user-designated source;
   otherwise check provenance before treating the Markdown as authoritative. Flag conflicting
   versions rather than silently combining them. Both deliverables are Markdown files.
2. Inventory every Component Description item, Business Rule, Acceptance Criterion and AC
   example table. Preserve original identifiers, column names/order, values, conditions,
   examples, and section/group context. Do not merge away repeated IDs in different groups.
3. Include every frontend-scope component, including dialogs, fields, nested actions and
   conditional/error states. Record the reason for any component excluded as backend-only
   or explicitly out of scope. Include every BR and every AC in the frontend assessment,
   including BE-only and shared rules, with ownership `FE`, `BE`, or `Both`.
4. The source may express ACs as Given/When/Then prose followed by example tables. Keep
   each AC and its clauses, and preserve each example table's original columns with the
   assessment columns appended. If no source table exists, explicitly label a normalized
   assessment board; do not pretend its columns were in the source.
5. [extract_story.py](scripts/extract_story.py) reads text from Confluence MIME/HTML
   `.doc` exports, HTML, Markdown and text. Its plain-text output is not a lossless table
   representation: inspect the decoded source HTML/table markup or a format-aware reader
   to preserve headers, merged cells, row groups and all original columns. For real Word/
   DOCX files use an appropriate reader; the helper intentionally rejects binary files.
6. Read only related requirement material needed to resolve references. List unresolved
   CQ items without inventing their answers. A requirement defines expected behavior;
   code defines current behavior. Keep the two distinct when they disagree.

## Trace the actual implementation

- Before locating or reading application code, read and apply the required
  [op-portal-codebase-guide](../op-portal-codebase-guide/SKILL.md) skill and its
  [architecture reference](../op-portal-codebase-guide/references/architecture.md).
  Use them to navigate layers, permissions, API/data flow, i18n, mocks, generated code
  and tests. Recheck the relevant implementation and record any drift as the guide directs.
  Reuse this context if already read for the current task; keep this skill's two-report
  format and requirements-based assessment scope.
- If `.codegraph/` exists, use CodeGraph before code searches/reads. Fall back to focused
  `rg`/file reads when it is unavailable or does not cover the needed source.
- Trace each interaction through parent page, nested components, state/form validation,
  action gating, hooks, HTTP calls, request serialization, response transformation and
  cache refresh. Do not infer completion from an exported component or available API hook.
- Use Component Description as the traceability backbone: map each source item/group and
  action to the APIs that load, validate, calculate or save it. Record the trigger, call
  conditions, request/response field mapping and related BR/AC. Identify local-only items,
  unwired actions and unverified mappings explicitly; do not invent an API for every field.
- Trace navigation, loading/empty/not-found/forbidden states, draft retention, errors,
  success handling, cancel/close behavior and currently unwired actions.
- For backend behavior, inspect actual route handlers/controllers, validators, services,
  repositories, persistence and dependency/error paths when accessible. Cite relevant
  file paths and function names. Inspect serialization and contract tests where useful.
- When the backend is absent, still write the backend report. Distinguish the confirmed
  client contract, mock-only behavior, and unverified server processing. Do not transform
  frontend invalidation, mocks, comments or expected rules into claims of real persistence,
  transactions, authorization, revalidation or audit guarantees.
- Keep the scope tied to the story; do not mix Payee recipients with COB payers or include
  unrelated fields from a shared endpoint. Explain projections instead of listing a whole
  shared entity merely because the DTO contains it.

## Ratings and evidence

Use only `None`, `Partial`, or `Full` as completion/satisfaction ratings:

- `Full`: all relevant requirements have supporting implementation evidence.
- `Partial`: functionality exists but is incomplete or incorrect; identify the gap.
- `None`: required functionality is confirmed not implemented.
- Unverified is an evidence condition, not proof of absence. If evidence is entirely
  unavailable, leave the rating unset (`-`) and explicitly write `Unverified:` in the
  missing/evidence explanation. Do not force it into None, invent implementation, or
  assign Full. If a verified part exists but the rest is incomplete/unverified, explain
  the verified part and limit a Partial assessment accordingly.

Attribute every assessment to actual source and relevant BR/AC/component identifiers.
For `Both` rules, Full requires the complete rule, not just its FE portion. Identify
confirmed missing behavior separately from verification limits. Do not add a fourth rating,
arbitrary percentages, or optimistic defaults. Compute requirement coverage only from the
explicit baseline counts and formula in the frontend report instructions.

## Request/response representation

- Declare path, query and required headers separately as parameters, including types,
  required/optional status, purpose and confirmed validation. Use a list for a few fields;
  a parameter/field table is permitted only inside an individual backend endpoint section.
- JSON blocks are for actual body examples, not parameter wrappers. GET has no request
  body; do not generate `{"path": ...}` or `{"query": ...}`.
- Use valid JSON examples with synthetic values. No TypeScript shapes, comments, ellipses
  or invented response wrappers. For 204 state the status and absence of a body, not
  `{}`, `null`, or `{"status": 204, "body": null}`.
- Preserve actual casing, nullable/optional behavior, pagination envelope and enum values.
  Mark response projections explicitly and explain relevant response fields.
- Explain rowVersion ownership, replace-all versus patch semantics, and calculation/OCR
  calls that do not save. Preserve required related lines when demonstrating a full-grid save.
- Document only relevant fields. Do not invent endpoints, permission strings, fields,
  validation limits, error codes, business logic, or answers to unresolved CQ items.
- Keep route paths, JSON keys, identifiers and technical enum values unchanged; write
  explanations in the report's required language.

## Report contract

The frontend report must contain:
`Initial Code Requirement Coverage`, `Component Assessment`, `Business Rule Assessment`,
and `Acceptance Criteria Assessment`.

- Start with the arithmetic mean of the Component, BR and AC fully-covered percentages,
  followed only by the requirement summary table, assessment date/time, commit ID and
  requirement document link. Keep formulas and calculation explanations out of this section.
  Put scope exclusions and verification limits in the relevant assessment rows.
  Follow the frontend reference's counting rules; do not equate this with test coverage.
- Omit the Current User Flow section; describe relevant behavior in the assessment rows.
- Component boards retain every original column, then append `API`, `API Fields`,
  `Evidence Notes`, `Completion`, and optionally `What's Missing` (include it when there
  are gaps). Do not add a `Mock Similarity` assessment column.
- BR and AC boards retain every original column, then append `Evidence Notes`, `Belongs To`,
  `Satisfaction`, `What's Missing`. Preserve all source rows and AC example tables.
- For every assessed component, BR and AC, describe current behavior and its evidence in
  that row's `Evidence Notes` cell. Explain which conditions are met or missing;
  a rating alone does not describe the current state. Explain FE/BE ownership from the
  responsibility required by the rule, independently of where code currently exists.
- Put file/function links, ownership rationale and FE-only ratings in the corresponding
  table rows; do not place evidence in separate prose or bullet lists.
  Do not replace original requirement columns with a smaller invented summary.

The backend report must omit a standalone current-flow section and contain every relevant API
as sequential sections `Endpoint 1: METHOD /path`, `Endpoint 2: METHOD /path`, etc.
Each endpoint first lists the source component numbers consuming its response (numbers only;
state no direct consumer when applicable), then the exact response fields used for display,
prefill, gating or local derivation. Distinguish these from submitted request fields and
post-save refetches. Each endpoint also contains Purpose, Parameters, Request, Response, Business Logic and Error
Handling, with headings/explanations in Vietnamese. There must be no API listing,
summary, comparison or gap table. Backend tables are allowed only for substantial
parameter/field descriptions within an individual endpoint. Use prose/lists for other
backend evidence limits and implementation gaps.
Connect endpoint sections back to the source Component Description IDs/groups and BR/AC,
with exact call conditions, field mappings and inspected backend file/function paths so a
backend developer can locate the corresponding handler and processing branch. When the
backend is unavailable, provide confirmed client entry points and search terms, explicitly
marked as lookup aids rather than verified backend symbols.
Include `Khoảng thiếu API so với yêu cầu frontend`: identify missing data, processing or
contract guarantees against specific Component, BR and AC identifiers, with affected
endpoints, evidence and required backend work. Separate confirmed contract/mock gaps,
unverified server behavior and unresolved decisions; identify FE-only gaps as such rather
than treating them as missing API functionality. Use prose/lists, not a gap table.

## Scope, files and verification

This workflow writes reports, not application fixes. Do not install dependencies, change
application/configuration code, commit, publish, or modify live backend data as a side effect.
Retain existing user edits and correctly scoped evidence when updating reports.

- Write UTF-8. On Windows avoid non-ASCII text through a default shell/Python encoding;
  use an explicit UTF-8 writer. The extraction helper sets its own stdout encoding.
- Use relative links from generated Markdown, with source line anchors where useful.
  Preserve literal plus signs in source filenames; validate with unquote, not unquote_plus.
- Reconcile source inventory versus report rows: component coverage including exclusion
  reasons, every BR, every AC/condition/example, original columns and appended columns.
  Confirm no item disappeared through merged-cell normalization or scope filtering.
- Run [validate_reports.py](scripts/validate_reports.py) for the two filenames, JSON,
  links, required sections/assessment columns and sequential backend endpoint format.
  This structural checker cannot prove language, full requirement coverage, ratings,
  business semantics; check those explicitly against source evidence.
- [validate_api_doc.py](scripts/validate_api_doc.py) remains a reusable single-document
  JSON/link checker. Full repository build/test gates are not needed for documentation
  alone unless requested or needed to resolve a concrete uncertainty.

From the repository root:

```text
python .agents/skills/op-portal-task-kickoff/scripts/extract_story.py "<source-story.doc>"
python .agents/skills/op-portal-task-kickoff/scripts/validate_reports.py "<story-folder>" --us US-OPP-025.3
```

Finish by linking both actual report files and briefly stating what was verified and
what remains unverified. Do not paste the reports into chat or claim backend/runtime
verification that was not performed.
