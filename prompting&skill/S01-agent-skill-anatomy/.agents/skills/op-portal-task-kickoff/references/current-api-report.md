# Backend report specification

## Approved example

Use the bundled [US-OPP-023.1 API report example](current-api-example.md) as the
user-approved format: no standalone current flow, component numbers and displayed fields
inside each endpoint, followed by API gaps against frontend Component/BR/AC requirements.
The example is a snapshot; evidence paths are illustrative text, not dependencies.
Reassess contracts, consumers, fields, processing, gaps and verification limits for each
requested story rather than copying this example's findings.

## Report structure

Generate `[US_NAME]-current-api.md` in Vietnamese. Keep technical HTTP/JSON identifiers
unchanged. This is a report of current implementation, not a proposed API design.

## Evidence and scope

Start with story/source references, scope, implementation revision if known, and evidence
limits. Omit the standalone current-flow section. Keep verified processing branches,
validation, persistence and errors inside the corresponding endpoint sections.

Distinguish:
- Actual backend source inspected (static evidence; runtime checks are separate).
- Client hook/DTO contracts only.
- Mock-only processing.
- Server behavior that could not be verified.

If backend code is unavailable, state that in Vietnamese. Describe only known boundaries
and client contracts; do not reconstruct service/database processing from requirements.
Generate both reports even in this case. Do not mark an unobserved API as nonexistent.

## Trace from Component Description to backend code

Organize the processing narrative around the source Component Description groups and user
actions. Preserve their IDs and labels (use section plus label when no ID exists). For each
item, identify the endpoint section(s) serving its data or action, or state that it is local
UI behavior, unwired, or unverified. Use keyed prose/lists, not a component-to-API table.
Several fields can share an endpoint; one action can require several endpoints.

For each endpoint, make the trace usable by a backend developer:
- Link the relevant component IDs, BRs and ACs to their source sections and to this endpoint.
- State the trigger and exact call conditions: entry/load, selection, save/confirm, prerequisites,
  permissions, record status, dependent field values and query enablement where present.
  Distinguish client gating from server enforcement; document early exits and no-call branches.
- Trace UI field -> form/state value -> serialized request key and response key -> mapping ->
  displayed/default/calculated value, covering relevant conversions, null/omitted values and enums.
- Give linked FE call-site/hook symbols and the HTTP method/path. When backend source is
  accessible, give the actual route registration/controller action -> validator -> service/handler
  -> repository/query/persistence path, including relevant DTO and dependency symbols.
- Describe each relevant processing branch as condition -> operation -> result/error, with
  file/function evidence. Include ordering, state changes, concurrency checks and side effects
  only when observed. Identify which related BR/AC each branch implements or leaves unmet.

Use real symbol names and relative file links with line anchors where useful. If a backend
layer does not exist in the inspected flow, describe the actual path rather than manufacturing
that layer. With no backend source, offer method/path, DTO/property names and FE call sites
as search anchors; explicitly say that backend handler names and processing remain unverified.

## Sequential endpoint sections

Use this structure for every relevant method/path, numbered without gaps:

```text
# [US_NAME] - Hiện trạng backend và API

## Endpoint 1: GET /api/v1/example/{id}
### Component sử dụng
### Trường dữ liệu hiển thị
### Mục đích
### Tham số
### Request
### Response
### Logic nghiệp vụ
### Xử lý lỗi

## Endpoint 2: PUT /api/v1/example/{id}
### Component sử dụng
### Trường dữ liệu hiển thị
### Mục đích
### Tham số
### Request
### Response
### Logic nghiệp vụ
### Xử lý lỗi

## Khoảng thiếu API so với yêu cầu frontend
```

Use these Vietnamese headings in the actual report. `Endpoint`, `Request` and `Response`
are technical heading tokens; all explanatory content is Vietnamese.

For each endpoint:
- **Component sử dụng:** list only source component numbers consuming this response for
  display, prefill, gating or local derivation. Do not repeat component names/descriptions.
  State `Không có.` if no scoped component directly consumes it; explain indirect
  dependencies in the field subsection instead. A save's submitted fields do not make
  their form controls direct consumers of the save response.
- **Trường dữ liệu hiển thị:** give exact response keys mapped to component numbers;
  identify list item paths, enum/date transformations, nullable fields, local derivations
  and error-field mapping. Distinguish direct response consumption from request-only
  values and values refreshed through another endpoint after a successful save.
- **Muc dich / Purpose:** explain its business role and what the current implementation
  actually supports. State whether the screen invokes it or it is only an available contract.
  Include source component/action identifiers, trigger and call/no-call conditions, and links
  to the inspected entry points described above.
- **Tham so / Parameters:** separate path, query, headers and body-field metadata. Include
  name, type, purpose, requiredness/nullability and validation supported by inspected code.
  Use lists for a few fields; a table is allowed when many parameters/fields warrant it.
- **Request:** show real body JSON, or explicitly state no body. Do not serialize path/query
  into fake request bodies. Identify version-token ownership and collection replacement.
  Use synthetic examples matching the inspected contract, not captured personal data. Explain
  which Component Description fields produce the relevant keys and any serialization changes.
- **Response:** show actual body JSON, relevant fields and their meanings, pagination,
  optional/null values and response transformations. Label projections. A 204 has no body.
  Do not repeat unrelated shared-DTO fields. Give a response per endpoint, not merely a
  reference to another endpoint's example.
  Connect relevant response keys to the component fields consuming them and distinguish the
  server wire body from client transformations. State the observed success status; if only
  DTO/client evidence exists, label the example and unknown status accordingly.
- **Logic nghiep vu / Business Logic:** follow actual validation, retrieval, mapping,
  calculation, persistence and dependency calls. Connect confirmed behavior to BR/AC IDs.
  Explain implemented-versus-expected differences here, including missing contract data.
  If only client/mock evidence exists, label each inference limit rather than asserting
  actual backend processing.
- **Xu ly loi / Error Handling:** list observed status codes, wire shapes/codes and failure
  conditions with supporting file/functions. Distinguish server wire responses from the
  frontend's normalized ApiError. Do not invent a generic error JSON for every endpoint.
  When unverified, state that; expected requirement errors are not confirmed server errors.

## API gaps against frontend requirements

Include `Khoảng thiếu API so với yêu cầu frontend` after the endpoint sections. For each
gap, identify the affected endpoint(s), Component/BR/AC numbers, observed evidence,
frontend impact and backend data/processing/contract work needed to satisfy the requirement.
Distinguish confirmed missing contract data or mock processing from server behavior that
cannot be verified. Keep unresolved CQ/BA/PO decisions explicit; do not invent new fields,
errors, handlers or a proposed API as if it already exists. If the API already supplies the
needed data and the frontend fails to render/use it, label that as FE work rather than an
API gap. Exclude deferred requirements from current-delivery gaps.

## Table restriction and coverage

Never use an API overview, endpoint listing, comparison or gap table, even as an appendix.
Tables are allowed only inside an endpoint for substantial parameter or field descriptions,
under Parameters, Request or Response. Put other processing/error/gap information in prose
or lists, including a final evidence-limits section if needed.

Cover every API the scoped story actually uses: initialization reads, currently wired
mutations, calculations, suggestions and supporting reads needed for the workflow.
Do not invent new endpoints to fill missing implementation. Do not list unrelated master
data fields just because they share an entity response. If one endpoint serves multiple
actions, explain each relevant branch in its section instead of duplicating the route.

All natural-language prose, table explanations, example narrative values and missing/
unverified notes are Vietnamese. Source identifiers, literal paths, enum tokens and
technical names remain unchanged. Preserve source evidence links and BR/AC identifiers.
