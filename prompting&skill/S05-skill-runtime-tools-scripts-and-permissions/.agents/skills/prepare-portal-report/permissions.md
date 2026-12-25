# Runtime permissions

The agent must already have access to the user-selected story directory. The script runs with the caller's OS permissions. It does not grant access or provide a sandbox.

| Operation | Minimum permission | Why | Limit |
| --- | --- | --- | --- |
| Select the skill | Read SKILL.md and relevant references | Determine whether the request matches | No repo-wide indexing needed |
| Run the helper | Execute the installed Python interpreter and read the bundled script | Apply deterministic table checks | Use isolated mode and disable bytecode writes. Standard library only |
| Preview | Read one local `<story>-current-fe.md` | Check table layout and calculate the preview digest | User-selected working folder, validated ID, regular file only, maximum 4 MiB |
| Save | Create one sibling `<story>-current-fe-review.md` | Let a reviewer compare removed evidence with the original | Explicit request, matching digest, exclusive creation. No overwrite or automatic retry |
| Return results | Write summary JSON to stdout | Explain counts and save status | No report cells in the summary |
| Other operations | None required | The task is local Markdown preparation | No network, credentials, package install, application execution, Git operations, deletion or source edits |

Use read-only execution for preview whenever available. For save, restrict writes to the chosen directory. The digest detects stale input, not user consent. The agent must enforce consent. Use a trusted local directory without concurrent writers. A storage failure can leave an incomplete review copy. Inspect it before taking further action.
