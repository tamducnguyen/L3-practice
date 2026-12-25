# P02 · Writing user stories with few-shot examples

**Do examples help a product analyst turn short briefs into consistently formatted user stories?** Both versions preserved all 20 content checks. The version with three examples also matched all 20 conventions in the target layout.

## Comparison

| Measure | [V1 · Zero-shot](prompts/v1.txt) | [V2 · Three-shot](prompts/v2.txt) |
| --- | ---: | ---: |
| Generated user stories | [5 stories](results/v1.md) | [5 stories](results/v2.md) |
| Requirements covered | 20/20 | 20/20 |
| Stories with actor, goal and benefit | 5/5 | 5/5 |
| Stories with testable Given/When/Then criteria | 5/5 | 5/5 |
| Unresolved decisions kept open | 2/2 | 2/2 |
| Target heading format | 5/5 | 5/5 |
| Exact “As a … I want … so that …” phrasing | 0/5 | 5/5 |
| Sequential AC labels and inline criteria | 0/5 | 5/5 |
| Explicit final open-question line | 0/5 | 5/5 |
| **Layout checks passed** | **5/20** | **20/20** |

### What changed in an actual story?

In [V1’s S2](results/v1.md#s2--multiple-rewards-in-one-box), one criterion covers both presentation and value accuracy. [V2’s S2](results/v2.md#s2--verify-rewards-from-a-box) separates them. A tester can now report a value mismatch against AC2 even when every visual detail passes AC1.

> **AC1** — Given my box contains multiple rewards, when the rewards are revealed, then show each separately with its icon, name, value and earned status.
>
> **AC2** — Given I am authenticated, when multiple rewards are revealed, then each displayed value must match the corresponding reward in my milestone result.

Both versions ask whether rewards should be sorted by value. Neither turns that question into a requirement.

## Experiment design

The [fixed holdout](holdout.txt) contains five English briefs adapted from [US-AXIS-020](../P01-instruction&context-design/report.md). S1 covers RNS-AC-001, S2 covers RES-AC-002, S3 covers ERR-AC-001 through 003, S4 covers RHS-AC-001 and 002, and S5 covers RES-AC-003 and 004. Sorting is a practice question added for this exercise. The recovery brief treats the backend claim rule as pending clarification following the P01 review.

Both prompts use the same instructions. V2 adds three complete input/output pairs about trains, saved books and listing uploads. They demonstrate time limits, empty states, recovery actions and unanswered questions without reusing the holdout stories.

I prepared the [rubric](rubric.md) before the runs. Two separate Codex agents each received one prompt and the same five briefs in order. Neither received the rubric or the other output. I reviewed the content manually and found no invented product rules. The [layout checker](score.cjs) tests four formatting conventions per story.

**Interpretation.** V1 used “so I can” or “so I know” and bold Given/When/Then bullets consistently. Its lower layout score reflects a different style. Only V2 saw the target conventions. I would choose V2 for a backlog that requires numbered criteria and an explicit record of unresolved decisions. This single run per prompt gives no evidence of improved factual coverage or repeatability.

## Reproduce

Replace `{{briefs}}` in each prompt with the full holdout. Use fresh sessions with identical settings and save each response under `results/`. Run `node score.cjs` to verify the prompt difference, examples and layout scores. Use the rubric to review meaning separately.

[Archived bug-classification experiment](bug-classification/report.md)
