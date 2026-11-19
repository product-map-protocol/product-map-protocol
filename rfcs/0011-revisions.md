# RFC 0011: Revisions

- **Status:** Accepted
- **Authors:** Project maintainers
- **Created:** 2026-11-19
- **Requires:** [RFC 0002](0002-spec-and-claims-format.md), [RFC 0003](0003-observations-and-verification.md), [RFC 0007](0007-queries.md)

## Summary

Claims sets and reports may name the **revision** of the build they describe:
a commit hash, a tag or a release version. Answers say which revision a
claim and a state come from. And `states`, `flags` and `describe` take an
optional `revision`, so a team that verifies every revision it ships can ask
what was checked on exactly that code.

## Motivation

A product's code moves faster than its map. A report says it observed build
`web`, but not which `web`: the one deployed this morning, or last week's.
Today that can only be written in free text, as in RFC 0005's
`source: observed on revision 4f2a91c`, where no tool can read it.

Two needs follow, and they aren't the same size:

- **Knowing when something was true, and on what.** Anyone reading a state
  should be able to see that `checkout/pay` matched on `4f2a91c` three days
  ago. That's provenance, and every product benefits from it.
- **Counting only what was checked on the code in front of you.** A team
  whose CI verifies each revision wants `states` to show green only where
  this commit was checked. A team that verifies by hand once a week would
  see everything turn unverified on every commit. So this has to be
  something a team opts into.

## Proposal

### The field

`revision` is an optional top-level key in a claims set and in a report.

```yaml
observations: "0.1"
build: web
spec-version: "1.4.0"
revision: 4f2a91c
```

A revision is a string with no spaces. Revisions are compared exactly as
written. The standard never orders them or asks whether one contains
another, because that would tie it to one version control system and to
products with a single line of history.

A claims set's `revision` says which code the claims were made against. A
report's says which code the run observed. One run observes one revision, so
the key belongs to the report, not to each result.

### In answers

`describe` gives each claim the `revision` of its claims set, and each state
the `revision` of the newest recent observation of its target, where its
report names one. A tool can then show "matched on 4f2a91c, 3 days ago".
The `states` answer is unchanged.

### Asking at a revision

`states`, `flags` and `describe` take an optional `revision` input. It's a
revision of the build asked about, so it needs `build`. Given a revision, an
observation is recent only if its report names that revision, and it's
still no older than `settled-within`.

- A report with no `revision` never counts at a named revision.
- Without the input, nothing changes: states age with time alone.

The choice sits with whoever asks, not in a file. The same build can be read
strictly in CI and loosely in a visualizer, and builds aren't declared in
the spec, so there's no one place a file could set it.

## Drawbacks

- At a revision, everything a run didn't cover is unverified. That's the
  point for a team that verifies every revision, and the reason it isn't the
  default.
- Exact comparison means `4f2a91c` and its full 40-character hash are
  different revisions. Teams pick one form and keep to it.

## Alternatives

- **Make revisions stale everything by default.** It would make the map
  wrong for most teams most of the time.
- **Order revisions, so an observation on an ancestor still counts.** It
  needs a version control system's history, which the standard doesn't
  read, and it would still count a change that broke the part.
- **A setting in the spec.** Builds aren't declared there, and the right
  choice differs between CI and a person browsing.
- **A revision on each result.** One run observes one revision. A report
  that mixed them would be two runs.

## Changes to other RFCs

- **0001:** the RFC table gains this RFC.
- **0002:** claims sets gain `revision`.
- **0003:** reports gain `revision`, and recent observations can be counted
  at a revision.
- **0007:** `states`, `flags` and `describe` gain the `revision` input, and
  `describe` reports revisions.
- **0010:** the HTTP binding passes `revision` like any other input.

## Open questions

- **Parts that didn't change.** With [references](0009-references.md) to
  code, a tool could keep an observation from an older revision when nothing
  behind its part changed. That needs references to point into code, which
  they don't yet.
- **Defaults in tools.** A tool could fill in the revision from the
  repository it runs in. `pmpviz` only uses one it's given, so an answer
  never changes without the person seeing why.
