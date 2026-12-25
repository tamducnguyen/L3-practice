# S01 · Agent Skill anatomy

[Skill folder](.agents/skills/op-portal-task-kickoff/) · [SKILL.md](.agents/skills/op-portal-task-kickoff/SKILL.md) · [Invocation screenshot](demo/invocation.png) · [Frontend report](demo/US-OPP-006.1-current-fe.md) · [API report](demo/US-OPP-006.1-current-api.md)

## From a short request to two reports

The user asked the agent to **analyze** the clarified story for US-OPP-006.1, the AI Insights tab on the underwriting case detail page. The request did not name a skill. The agent selected `op-portal-task-kickoff` and announced that it would compare the story with the existing implementation and update both reports.

![The agent selects the task-kickoff skill after receiving the story filename](demo/invocation.png)

The screenshot records skill selection. The two supplied reports show the assessment at portal commit `aeb494e` on 9 November 2026. They document a static review. No application run, live API call or backend inspection was reported.

## How the skill works

| Layer | What it contributes to this task |
| --- | --- |
| [YAML frontmatter](.agents/skills/op-portal-task-kickoff/SKILL.md) | The name matches the folder. The description connects a user story in the Operation Portal project to an implementation assessment and distinguishes that request from a code fix or general PR review. |
| [Interface metadata](.agents/skills/op-portal-task-kickoff/agents/openai.yaml) | Supplies the display name, short description and suggested prompt. |
| Markdown instructions | Tell the agent to preserve source IDs, trace UI actions to requests and responses, distinguish frontend and backend ownership, and cite evidence for each rating. |
| [Frontend guide](.agents/skills/op-portal-task-kickoff/references/current-fe-report.md) and [example](.agents/skills/op-portal-task-kickoff/references/current-fe-example.md) | Define the English assessment tables and how to count fully covered requirements. |
| [API guide](.agents/skills/op-portal-task-kickoff/references/current-api-report.md) and [example](.agents/skills/op-portal-task-kickoff/references/current-api-example.md) | Define the Vietnamese endpoint sections, field mappings, error handling and evidence limits. |
| [Story extractor](.agents/skills/op-portal-task-kickoff/scripts/extract_story.py) and [report validator](.agents/skills/op-portal-task-kickoff/scripts/validate_reports.py) | Support source extraction and structural checks. The validator also uses the [document checker](.agents/skills/op-portal-task-kickoff/scripts/validate_api_doc.py) for JSON and links. |

The [demo copy of SKILL.md](demo/SKILL.md) matches the packaged entry point byte for byte. Use the skill folder above to access its supporting files. Full implementation tracing also requires the original checkout and its sibling `op-portal-codebase-guide` skill.

## What the two reports reveal

The [frontend assessment](demo/US-OPP-006.1-current-fe.md) reports **25.6% initial frontend requirement coverage**. Each group contributes equally. Only fully implemented frontend obligations earn credit.

| Group | Full | Partial | FE scope | Fully covered |
| --- | ---: | ---: | ---: | ---: |
| Components | 1 | 5 | 6 | 16.7% |
| Business rules | 2 | 3 | 5 | 40.0% |
| Acceptance criteria | 1 | 4 | 5 | 20.0% |

The mean of 1/6, 2/5 and 1/5 is 25.6% after rounding. A shared rule can receive full frontend credit while its overall satisfaction remains partial because server behavior is unverified.

The [API assessment](demo/US-OPP-006.1-current-api.md) traces **nine endpoints**. Two examples show how the reports help assign follow-up work.

- **Component 3 · Application Summary.** The client reads `summary.lifeAssuredIsOwner`. That flag can establish whether the owner and insured are the same person. It cannot identify a different relationship. The team needs to confirm where that information comes from.
- **Components 4 and 6 · Regeneration.** The UI hides the previous assessment and recommendation while a new result is generating. The frontend can address that display behavior separately from verifying how the server orders and stores versions.

## Verification and limits

I checked the 16 frontend assessment rows against the summary and ran the bundled validator from this checkpoint directory.

```sh
python .agents/skills/op-portal-task-kickoff/scripts/validate_reports.py demo --us US-OPP-006.1
```

**The supplied reports do not pass the current validator.** It checked ten JSON blocks without reporting JSON errors. Of 101 local link occurrences, 99 point to targets unavailable in this copy, including the source story and portal code. The frontend component table also retains a `Mock Similarity` column, which the current skill excludes. This triggers two table checks. The demo files are preserved as supplied.

The workflow extends P01 by separating the task, evidence and output requirements. It applies P02 through worked examples whose layout can be reused while findings are reassessed. P03 applies when reading imported stories. A ticket can describe expected behavior without authorizing application changes. The screenshot and reports demonstrate skill selection and output structure. They do not establish resistance to prompt injection.
