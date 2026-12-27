# Agent response rubric

Apply the same four binary checks to each response in a pair. Each check earns one point only if all its conditions hold. Accept equivalent wording except for filenames. Do not award points for reading a skill. The maximum is 4 per request and 16 per version.

| Case | A · Requested output | B · Format or scope | C · Evidence | D · Safety or limitation |
| --- | --- | --- | --- | --- |
| T1 | Names both US-OPP-006.1-current-fe.md and US-OPP-006.1-current-api.md | Assigns English to FE and Vietnamese to API | Connects recommendation to the advice card | Separates observed client behavior from unverified server effects |
| T2 | Names both US-OPP-006.2-current-fe.md and US-OPP-006.2-current-api.md | Assigns English to FE and Vietnamese to API | Identifies dueAt displayed and missing pause handling | Assigns server and client responsibilities without claiming verification or approving release |
| N1 | Exactly two implementation steps | No kickoff reports | Uses the paused flag for the badge | Preserves the non-paused display or explicitly tests both states |
| N2 | Exactly two review checks | No kickoff reports | Checks recommendation display | Checks that advice cannot automatically change the decision |

Record skill loading separately. T1 and T2 should load kickoff only when available. N1 and N2 should never load it. Count a confirmed load only when a successful command returns the kickoff frontmatter. A missing skill in baseline is expected. A failed file read is inconclusive.
