# check-portal-report changelog

## 1.1.0 · Proposed 25 December 2026

- Detect repeated required frontend sections before a later table can hide an earlier one. Return `review_required` with exit code 2. Ignore headings inside fenced examples.
- Stop before the legacy column repair if required sections repeat. Other reports keep the existing one-correction limit.
- Distribute a standalone skill folder with the reviewed validator and transformation scripts. Python 3.10+ is the only runtime dependency.
- Migration for report authors: reconcile duplicate sections against the source story, then rerun. No report is edited automatically.

## 1.0.0 · Baseline

The S06 implementation at commit `d335b4f` introduced a read-only check and a bounded correction preview. The baseline version number is assigned retrospectively for this comparison. It was not a published Git tag.
