# Frontend report specification

## Approved example

Use the bundled [US-OPP-023.1 frontend report example](current-fe-example.md)
as the user-approved worked example for future frontend reports: a concise Initial section,
source component columns followed by API/API Fields and assessment columns, and evidence
inside the Component, Business Rule and Acceptance Criteria tables. Preserve the requested
story's own source columns and content; its endpoints, field mappings, findings, ratings,
coverage, date and commit must come from that story's inspected baseline.
The bundled example is a snapshot; its evidence paths are illustrative text and do not
need to resolve when using the skill in another checkout.

## Report structure

Generate `[US_NAME]-current-fe.md` with analysis in English and four required sections:
Initial Code Requirement Coverage, Component Assessment,
Business Rule Assessment, Acceptance Criteria Assessment.
Use actual code as evidence of implemented behavior and the source requirements as expected behavior.

Treat the source Markdown/document tables as the inherited requirement baseline, not a
template to summarize or redesign. Keep separate tables for distinct source groups and
use section plus ID to distinguish repeated identifiers. Source requirement text may remain
in its original language; all added analysis and explanations are English.

## Initial Code Requirement Coverage

Keep this report section limited to the overall initial coverage percentage, the requirement
summary table, assessment date/time, commit ID and a link to the requirement document.
Do not include formulas, calculation explanations, methodology, test logs, visual comparisons
or introductory paragraphs. Preserve verification limits and exclusion reasons in the relevant
assessment rows instead. Initial code means the working-tree baseline inspected for this
report, not a guessed historical implementation. Preserve an explicitly recorded historical
baseline separately when updating to a different baseline.

Show a summary table with separate Component Description, Business Rule and Acceptance
Criteria rows and these columns: `Requirement Group`, `FE-Scope Total`, `Full`, `Partial`,
`None`, `Unverified`, `Fully Covered (%)`. Use:

`Fully Covered (%) = Full / FE-Scope Total * 100` (round to one decimal place).

- Count each component source item or BR/AC identifier once within its source group. Count
  an AC together with all its clauses and example rows as one unit; Full requires all its
  relevant FE conditions/examples. Do not inflate totals by counting notes, normalized
  merged cells or example rows again. Distinct source groups with repeated IDs stay distinct.
- Components use their Completion rating. Include only FE-scope components. For BR/AC,
  include FE and Both items, assess the FE responsibility separately, and cite its evidence
  in each row's Evidence Notes cell. These FE-only counts do not change the inherited board's Satisfaction:
  a Both rule still requires FE and BE evidence for overall Full.
- Exclude BE-only and explicitly out-of-scope items from FE denominators, list their counts
  and reasons, and retain BE-only BR/AC rows in the full assessment boards.
- Full, Partial, None and Unverified counts must sum to FE-Scope Total. If FE evidence
  cannot support a rating, count it as Unverified. Partial receives no fractional credit;
  do not assign it an arbitrary 50%. A partially verified item is Partial only when its
  FE implementation supports that assessment under the main skill's evidence rules.
- Keep Unverified items in the denominator so missing evidence cannot inflate the result.
  With unresolved items, describe the percentage as confirmed full coverage, a lower bound
  on actual implementation coverage; do not claim those items are absent. Use `N/A` when
  a denominator is zero and explain why.

Calculate the headline `Initial FE requirement coverage` internally using:

`Overall (%) = (Component Fully Covered (%) + BR Fully Covered (%) + AC Fully Covered (%)) / 3`.

Give the three groups equal weight; calculate with unrounded group percentages and round
only the displayed result to one decimal. Show each group's counts and percentages in the
summary table; do not print the formula or its substitution in the report. This is a mean of three assessment perspectives that may
overlap, not a pooled Full/Total count or a count of unique requirements. If any group has
zero FE-scope items, show its percentage and the overall mean as N/A and explain why;
still show the other group percentages.

This is source-requirement implementation coverage, not test/line coverage, visual
similarity or proof of end-to-end backend completion. State the evidence basis (static
inspection, tests or runtime checks) in the relevant assessment rows and reconcile every
count to the detailed boards.

Do not include a Current User Flow section. Put current behavior, conditions, state/error
handling and source evidence in the relevant assessment rows, distinguishing static,
test, rendered and runtime evidence.

## Component Assessment

Inventory every Component Description item within frontend scope, including section-level
states, fields, actions, dialogs and conditional displays. Preserve each original identifier,
section context, column name/order and source requirement content. Expand merged rows/cells
without losing any conditions; include an exclusion explanation for backend-only/out-of-scope
items rather than silently dropping them.

Copy each source component table's columns in their original order, then append:
- `API`: actual HTTP method/path supplying the component; identify save endpoints separately
  when relevant. State Local only, Deferred or Unverified rather than inventing an endpoint.
- `API Fields`: exact response keys consumed and request keys submitted, labeled by direction;
  include relevant transformations, local derivations and context/version fields.
- `Evidence Notes`: current behavior, call conditions and linked file/function evidence.
- `Completion`: None, Partial or Full, with implementation evidence.
- `What's Missing`: optional per the output contract; include it whenever there are gaps
  or verification limits. State specific missing function, behavior or UI detail.

For each row, describe what happens now: visibility/editability/requiredness/defaults,
event handling, validation and conditional behavior relevant to that item. Put this in the
Evidence Notes cell with file/function evidence; do not replace the original
Description with an implementation summary. Link the action's hook/API and relevant request/
response fields where applicable, cross-referencing the backend report's endpoint section.
Distinguish present UI, working interaction and saved behavior. Identify each unmet source
condition in What's Missing, or state that no gap was found within the verified scope.

Do not hardcode a reduced set of columns. A source may include No., Component, Component Type,
Editable, Mandatory, Default Value, Description, D365 Mapping, Data Mapping and Field Status;
retain whatever columns the actual source has, not only this example set.

Assess the required fields, states and interactions against the source requirements and
actual implementation. Do not add a `Mock Similarity` assessment column or perform mockup
comparison as part of this workflow.

## Business Rule Assessment

Include every original business rule, including FE-only, BE-only and shared rules.
Preserve all source table columns and identifiers. Append exactly the assessment fields:
- `Evidence Notes`: current behavior, linked source evidence, ownership rationale, FE-only
  coverage rating and distinct FE/BE verification limits.
- `Belongs To`: FE, BE or Both, based on the rule's responsibilities.
- `Satisfaction`: None, Partial or Full, with evidence limited to what was verified.
- `What's Missing`: missing logic, incorrect behavior or unverified requirement parts.

Do not mark a BE rule Full because a frontend request includes a field, or mark it None
because the backend repository is unavailable. Use the main skill's unverified convention.
For Both, report the FE/BE evidence separately and reserve Full for the entire rule.

Classify the required responsibility, not the location of today's implementation:
- FE: presentation, local interaction, client state and UX behavior with no required server duty.
- BE: authoritative validation, authorization, persistence, calculations or integrations required
  on the server. Showing a result in the UI alone does not transfer that responsibility to FE.
- Both: the requirement combines client behavior with server enforcement or processing.

Explain the classification briefly in Belongs To or Evidence Notes. Apply the same reasoning to
ACs; for mixed clauses retain their full text and identify FE and BE responsibilities separately.
For each BR/AC, describe the current implemented behavior, evaluated conditions and evidence,
then distinguish confirmed gaps from unverified parts in What's Missing. Client validation
does not prove authoritative server validation. Report what can be verified for a BE-only row
without excluding it or guessing its implementation status.

## Acceptance Criteria Assessment

Include every AC, Given/When/Then condition, branch and example table from the source.
Preserve all original columns when a source AC table exists; append `Evidence Notes`, `Belongs To`,
`Satisfaction` and `What's Missing` as above. Keep separate example tables if their
original columns differ rather than flattening them into one invented summary.

When ACs are prose instead of a table, retain their original IDs and clauses and explicitly
label a normalized assessment board using AC ID, Given, When and Then before appending
the assessment fields. This is a conversion of prose, not an original source-table schema.
Retain and assess any example tables with their original columns separately.

Link each assessment to source files/functions and the actual interaction/API behavior.
Existence of a named function, mock fixture or endpoint is not sufficient completion evidence.
Preserve source identifiers and technical values; all explanatory content is English.

## Ratings and coverage reconciliation

- Full requires all relevant required behavior to be implemented with supporting evidence.
- Partial requires an existing implementation with identifiable missing/incorrect parts.
- None means confirmed not implemented. Missing evidence is explicitly Unverified, not None.
- When no rating can be supported at all, leave it unset (`-`) and explain Unverified in
  the missing/evidence cell. It is not a fourth satisfaction rating.
- Keep evidence notes and source links/function names inside the corresponding component,
  BR and AC table rows, not in separate prose or bullet lists, without dropping or
  replacing any original source column. Do not invent limits, rules or conditions.
- Reconcile source item/row counts, all original identifiers, source column order, every
  BR, every AC and every example. Document exclusions only for frontend component scope.
  Do not exclude BE-only business rules or acceptance criteria from these boards.
