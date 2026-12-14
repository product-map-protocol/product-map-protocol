---
name: observe
description: Check whether a build of a product does what its Product Map Protocol spec and claims say, and write an observation report. Use to verify a change before it counts as done, or to check a whole build or one area of it.
---

# Observe a build

An observation says a statement was seen true or false, at a time, with
evidence. It's how a change is verified, and how a claim earns trust. The
rules are in [spec/v0.1/verification.md](https://github.com/product-map-protocol/product-map-protocol/blob/main/spec/v0.1/verification.md);
the report format is in [spec/v0.1/files.md](https://github.com/product-map-protocol/product-map-protocol/blob/main/spec/v0.1/files.md#the-report).

## Choose what to check

- **A change:** exactly what it touched: the subjects `confirm-draft`
  returned, or the ones the `build` skill changed. Map each acceptance check
  in the requirements to a result:
  - `R-<subject>`: a result for that subject;
  - `R-<subject>-<kind>-<target>`: an entry in that result's `links`;
  - `unchanged <subject>`: a result for that subject, so "not affected" is
    shown, not assumed.
- **A build or an area:** a selector such as `posts/**`.

Write the choice in the report's `selection`. Anything in it you couldn't
check goes in `skipped`, with a reason.

## Check each one

1. Read the statement with `describe`: the intent, the claim, `given` and
   `within`. Decide what you check: `intent`, `claim`, or `both` when they're
   the same statement.
2. Drive the build the way a person would, and record what happened as
   evidence: plain text, or a `ref` to a log, screenshot or run. Evidence
   with personal or customer data is stored by reference only.
3. **Negative control**, required for every `matches`: run the same check
   where it must fail (the condition not met, the time not yet passed, the
   feature off) and record that it did. A check that can't fail proves
   nothing.
4. Record the links you saw leaving the subject, including ones nobody
   asked about.
5. Respect `side-effects` and `needs-isolation`: don't check those against
   an environment where the effect would reach real people, and skip them on
   a busy system, saying why.

## Write the report

`reports/<build>-<date>.observations.yaml` (or the project's naming), with
`build`, `spec-version`, `verifier`, `selection`, `started`, `finished`,
`results` and `skipped`. Never edit an earlier report; a new one supersedes
it. `validate`, and fix every error.

## Say what it means

`states` for the build. For a change, it's done when every touched subject
and link is `settled`. For anything else, tell the person in plain words what
was expected, what was seen, and what the state means, then hand mismatches
to the `reconcile` skill.
