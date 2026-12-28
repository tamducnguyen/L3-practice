# S07 · Skill distribution and lifecycle

[Updated skill](../S06-skill-instructions-workflows-and-feedback-loops/.agents/skills/check-portal-report/SKILL.md) · [Changelog](CHANGELOG.md) · [Evaluation results](results.json) · [Release builder](package_skill.py)

## Release decision

**Propose check-portal-report 1.1.0 for review.** The [baseline](https://github.com/tamducnguyen/L3-practice/commit/d335b4fa13fda6f0507d7dc71137834cfcdfe2d8) could mark a report clean when two acceptance criteria sections contradicted each other. The section parser kept only the last table. The update checks for duplicate required headings before assessment or repair.

In the [reproduction case](fixtures/US-OPP-997.1-current-fe.md), the first table says the case reference is missing on initial load. The second says it is rendered. Version 1.1.0 returns `review_required` after one check. The author must reconcile those statements against the source story.

## Ownership and dates

| Responsibility | Proposed policy |
| --- | --- |
| Owner | [@tamducnguyen](https://github.com/tamducnguyen) maintains the skill, reviews findings and coordinates releases. |
| Version | 1.1.0 is the proposed release. The baseline label 1.0.0 refers to S06 commit `d335b4f`. |
| Review by 25 March 2027 | Recheck the portal heading contract, rerun the suite and decide whether to renew or replace this version. |
| Retire on 30 June 2027 | Remove 1.1.0 from active distribution unless a reviewed change extends support. Notify users, identify the replacement and retain the release evidence. |

The dates are maintenance decisions recorded in skill metadata. No automated shutdown or release is scheduled.

## Evaluation

The [evaluation script](evaluate.py) restores the four baseline runtime files from Git, builds the candidate in an isolated temporary folder and supplies identical inputs to both versions. It checks exit codes, source preservation, early stopping and equality between the packaged and in-repository candidate. The input reports stay local.

| Cases | S06 baseline | 1.1.0 candidate |
| --- | ---: | ---: |
| Repeated required sections, including conflict plus repair | 1/5 | 5/5 |
| Single table, fenced example and quoted instruction | 3/3 | 3/3 |
| Portal reports 006.1, 006.2 and 008.1 | 3/3 | 3/3 |
| **Expected decisions** | **7/11** | **11/11** |

The original portal outcomes remained unchanged. AI Insights produced a corrected preview after two checks, Summary was clean, and Medical Requests List still required review. The package refused to overwrite an existing release directory. The skill metadata validator passed. These checks measure structural decisions. They cannot resolve competing business claims.

## Review and distribution

1. Review the changes to the existing S06 skill alongside the changelog and results in this PR. Verify the new early stop, the unchanged correction budget and the package file list. Resolve review feedback before merging.
2. From this folder, run `python -I -B evaluate.py` for eight portable cases. Use `python -I -B evaluate.py --portal` for all eleven with the sibling portal checkout. Git must contain the baseline commit. Use Python 3.10 or newer.
3. After approval, build from the reviewed commit with `python -I -B package_skill.py staging/1.1.0`. Distribute the resulting `check-portal-report` folder, including the changelog, reference and runtime scripts. Record the source commit with the release. No portal reports are bundled.
4. Install the reviewed folder under the target project's `.agents/skills/` after archiving any previous version outside the discovery directory. Check that the reproduction case returns exit code 2 and the duplicate-section explanation. Keep only one active version.
5. If a regression appears, withdraw the candidate and restore the prior reviewed checkout with its S01 and S05 dependencies. Route repeated sections to manual review while using the baseline. Record the rollback and rerun the relevant cases before redistributing.

The PR is the review record. The changelog and evaluation remain in this folder so a reviewer can inspect the change without installing it.
