---
name: implement
description: Take an OpenSpec change from tasks to archive - settle open questions, implement with unit tests, review the code, then archive. Use when the user says "implement", "/implement <change>", or asks to build or finish a planned change end to end. For only working through tasks, without review or archiving, use openspec-apply-change.
argument-hint: '[change-name]'
---

# Implement a change

Run the phases in order. This skill adds a branch, decisions, tests and review around the OpenSpec skills; those skills stay in charge of their own steps. Invoke each one with the Skill tool rather than reproducing it from memory.

If the work was started earlier, still do the branch check in phase 1, then find the first unfinished phase from the task checkboxes, the diff and the conversation, and continue there.

## 1. Select the change and branch

Select the change: the name given, else the one in the conversation, else the only active one. If several fit, ask.

Then check the current branch with `git branch --show-current`, before editing any file:

- On `main`, `stage` or `dev`: create a new branch from it with `git switch -c <name>`.
  - `/implement add-business-management`: use the change name as is, `add-business-management`.
  - A longer description: make up a short kebab-case name for the work, such as `business-address-search`.
- On any other branch: stay on it.

Uncommitted changes move to the new branch with you; do not stash or discard them. If a branch with that name already exists, ask whether to continue on it or use another name. Tell the developer which branch is used.

## 2. Settle open questions

Read its proposal, design, specs and tasks, and the code they touch. `tasks.md` may end with a "Workflow follow-up" section naming changes that must be archived first: if one of them is still active, tell the developer and ask which change to implement.

Before editing code, look for:

- requirements that are unclear, or that contradict each other or the current code;
- choices the artifacts leave open ("either", "TBD", an open question in the design);
- strong tradeoffs the design does not mention: data loss, security, a public contract, a new dependency or paid service, a decision that is expensive to reverse;
- things only the developer can provide, such as an API key.

Ask about these together with `AskUserQuestion`, giving the consequence of each option and your recommendation first. Do not ask about what the artifacts, `CLAUDE.md` or the code already answer, or about small reversible details: decide those and mention them in the final report. If nothing is open, say so in one line and go on.

When an answer changes the plan, record it with `openspec-update-change` before coding, so the specs that get archived describe what was built.

The same applies later: if a real choice appears during implementation, stop and ask then.

## 3. Implement

Invoke `openspec-apply-change` with the change name. In addition to its steps:

- **Unit tests are part of every task**, even when the task does not mention them. Cover the spec scenarios the task implements, including failures and edge cases. Database tests (`*.db.test.ts`) are added where Postgres behavior matters; they do not replace unit tests. Do not tick a task whose tests are missing or failing.
- **Tasks that need a browser** stay unticked until the developer has checked them. Reaching them means this phase is finished, not blocked.
- A task that cannot be completed, for example because a key is missing, stays unticked. Tell the developer why.

Finish with everything passing:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @salonhub/api test:db   # when the API, database or shared contracts changed
```

`test:db` needs the local database (`pnpm docker:up`). If a check cannot run, report it as not run, never as passed.

## 4. Review

Run `code-review` on the changes of this implementation in a fresh context, so the reviewer does not inherit the implementation conversation and its assumptions. Either:

- start a new session or clear the context first and invoke `code-review` there, or
- delegate it to a subagent (Agent tool) and pass it only the change scope: the branch, the base it diverges from, the change name and its specs path. The subagent should not get the conversation history.

Check each finding against the code and fix the real ones as described in "Fixing a bug". Tell the developer which findings you rejected and why; ask when a fix would change specified behavior.

Rerun the phase 3 checks after fixing. If the fixes were substantial, review them again, in a fresh context again.

## 5. Test in Chrome (switched off)

Skip this phase: the developer tests in the browser. Do not open one. Tell them which web scenarios and browser tasks to check, and tick those tasks only when they say the criteria hold.

<!-- Switched off for now to save tokens. To switch it on again, remove the paragraph above and these comment marks.

Use the developer's real Chrome through Claude in Chrome (`mcp__claude-in-chrome__*`). Do not substitute the built-in browser or a headless one: if Chrome is not connected, ask the developer to connect it and wait.

1. Apply pending migrations and seeds to the local database (see `docs/data-model.md`), then start the API and web app if they are not running. Web is on `http://localhost:3000`.
2. Open the app in a new tab and **ask the developer to sign in there**. Wait for their confirmation. Never type their password or a one-time code, and never sign them out. If the change needs several roles, say which account is needed at each point.
3. Walk through every web scenario in the change's specs and its browser tasks. Include error states, a reload to confirm data was saved, both languages (`/en` and `/ua`), and a 375 px wide window. Watch the console and network for errors.
4. Work with test records you create, and remove them afterwards. Ask before a scenario that would delete or irreversibly change the developer's account or data that existed before.

For each problem: fix it as described in "Fixing a bug", then repeat the scenario in Chrome. If fixes were substantial, return to phase 4.

If the change has no web-visible effect, tell the developer and exercise its API endpoints instead.

Tick the browser tasks once their acceptance criteria were seen to hold.
-->

## 6. Archive, after the developer agrees

Report briefly:

- what was built, and decisions made along the way;
- results of the checks, the review and what the developer tested in the browser;
- anything unticked, not verified or left out;
- proposed rules from the developer's corrections that they have not answered yet.

Then **ask the developer whether to archive, and wait for an explicit yes**. Approval of an earlier phase does not count. Do not offer archiving while a check or scenario fails. If tasks are still open, name them in the question.

On yes, invoke `openspec-archive-change` with the change name. It asks its own question about syncing specs; let the developer answer it. Carry out the "Workflow follow-up" items of `tasks.md` as part of the sync, or right after archiving where an item says so.

Do not commit or push unless the developer asks.

## Fixing a bug

This applies to every bug, whether it comes from the review, the developer or the change itself:

1. Before touching the code, write a test that reproduces the bug. Prefer a unit test; use `*.db.test.ts` when the bug depends on Postgres.
2. Run it against the current code and confirm that it fails because of the bug, not because of a mistake in the test. If it passes, it does not reproduce the bug: correct the test or look for the cause again.
3. Fix the code, without weakening the test to make it pass.
4. Confirm that the test passes, then rerun the affected checks.

If a test cannot reasonably reproduce the bug, such as a purely visual problem, say so and why, and ask the developer to check the fix in the browser.

## When the developer asks for a fix

This applies at any point after phase 3, including after archiving. Fix the problem first; if it is a bug, as described in "Fixing a bug". If the fix changes specified behavior, update the specs too.

Then work out why it happened, and whether the same mistake is likely in other changes:

- **Likely to repeat:** a project convention that is not written down, a rule that is written but unclear or easy to miss, a wrong assumption about the codebase or its tools, or a check this skill should have made.
- **One-off:** a typo, a detail of this feature, or the developer changing their mind. Do not propose a rule for these.

If it is likely to repeat, ask the developer whether to record it, showing the exact wording and where it would go:

- `CLAUDE.md`: how code should be written or structured, in the section it belongs to.
- This skill: how the work is done, such as a missing question, check or browser scenario.

Prefer sharpening an existing rule over adding one, and keep it to one or two lines that state the general rule, not the incident. If a test or lint rule could enforce it, suggest that instead. When there are several fixes, collect the proposals into one question. Edit `CLAUDE.md` or this skill only after the developer agrees.
