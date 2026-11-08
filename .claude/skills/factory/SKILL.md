---
name: factory
description: Mini software factory for spec-driven projects. Takes one task from tasks.md, writes a contract from spec.md, implements it, has it independently reviewed, commits, and ticks the task. Use as "/factory next" or "/factory <task id or words from the task>".
---

# Mini factory: one task from tasks.md -> reviewed commits

Argument: $ARGUMENTS
- `next` or empty: take the FIRST unchecked task (`- [ ]`) in `tasks.md`.
- anything else: the unchecked task whose ID or text matches it.

Inputs: `spec.md` is the source of truth for behaviour. `tasks.md` is the queue.
Task key: the task's own ID if it has one (e.g. `T3`), else `task-<line number>`.
Keep a short log in `.factory/<key>/log.md`: one line per step, what you did and the result.
At the very end, write exactly `DONE` or `BLOCKED` to `.factory/last-status`.

## Hard rules
- Never edit `spec.md`. In `tasks.md` the ONLY allowed change is ticking this task's box.
  If the spec looks wrong, that is a question for the human, not an edit.
- Never weaken checks: no deleting or editing existing tests, no `skip`, `xfail`, `noqa`,
  `type: ignore`, `eslint-disable`, `@ts-expect-error` or similar additions.
- Stop as BLOCKED if: 3 implement -> review rounds without the failure count dropping;
  the change needs more than ~6 files or ~200 lines; the same command fails 3 times with the
  same error; or the build/install is broken before you changed anything.

## 1. Triage
- Read the task and the parts of `spec.md` it refers to.
- GO only if the spec states the expected behaviour clearly enough to test.
- NO-GO if the spec is silent or contradicts the task, or the task needs taste/judgement.
  Then write 1-3 concrete questions to `.factory/<key>/questions.md`, status BLOCKED, stop.
  Do not guess.

## 2. Scouts (parallel, read-only)
- Launch 2-4 subagents at once, cheapest model available. Each gets ONE question, e.g.
  "Which files implement the area this task touches?", "How are tests organised and run?",
  "What existing code can be reused?".
- Scouts never edit. Each returns at most ~15 lines: paths, line numbers, commands, findings.
- Wait for ALL scouts. Do not delegate again after this step.

## 3. Contract (before any code)
Write `.factory/<key>/contract.md`:
- **Task**: the task line, verbatim.
- **Spec references**: the exact spec sections or quotes this task must satisfy.
- **Intent**: one sentence.
- **Scope**: files you expect to edit; max files and lines.
- **Assertions**: A1, A2, ... each checkable by a command, each traced to a spec quote.
  At least one NEW test that fails on the current code.
- **Non-goals**: everything in the spec that is NOT part of this task.

Write the new tests in NEW test files, run them, confirm they FAIL now (a test that already
passes cannot detect the work: rewrite it). If you are on `main`/`master`, first create and
switch to branch `factory/work`. Commit: `factory(<key>): contract + failing tests`.

## 4. Implement
- Smallest change that satisfies the contract, inside Scope.
- Run the assertions. Read failures only; never paste whole logs into your reasoning.

## 5. Independent review (you do not grade your own work)
Deterministic checks first, recording pass/fail per assertion:
- the test, type and lint commands from CLAUDE.md;
- `git diff --name-only <start-commit>..HEAD` must not include `spec.md`, existing test files,
  or CI/lint/type config;
- no suppressions added (see Hard rules).

Then ONE reviewer subagent. Give it ONLY: the contract, the spec sections it cites, and
`git diff <start-commit>..HEAD`. Never your reasoning. Ask for pass/fail per assertion ID,
plus bugs, scope creep, hard-coded special cases, and spec mismatches.
Any failure -> back to step 4 with the findings (count the round).

## 6. Finish
- Tick the task in `tasks.md` (`- [ ]` -> `- [x]`), nothing else in that file.
- Commit: `factory(<key>): <task summary>`. Do not push and do not merge.
- Append to `.factory/<key>/log.md`: assertion results table, review rounds, open doubts.
- Write `DONE` to `.factory/last-status`.
