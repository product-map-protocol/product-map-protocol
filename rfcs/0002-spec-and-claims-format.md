# RFC 0002: Spec and claims format

- **Status:** Accepted
- **Authors:** Project maintainers
- **Created:** 2026-11-11 — split out of RFC 0001
- **Requires:** [RFC 0001](0001-foundation.md)

## Summary

RFC 0001 fixed the model: a tree of subjects, each with an intent, a claim per
build, and observations. It also fixed the format direction: YAML, defined by
JSON Schemas. This RFC defines the vocabulary for the files people and agents
actually write: the spec (tree, intents, invariants) and the claims set for a
build. It covers IDs, tags, selectors, example tables, the manifest,
versioning and retiring subjects.

Observation reports are RFC 0003's. Bootstrapping is RFC 0004's. Only the ID
scheme here needs to be settled before RFC 0003 can be finished.

## Starting point

Illustrative only, carried over from RFC 0001. [RFC 0005](0005-vocabulary.md)
replaces it with the real vocabulary, and drops `parent`:

```yaml
# spec: the product's tree and intents
spec: "0.1"
subjects:
  - id: checkout/full-slot
    intent: You can't buy a ticket for a full slot.
  - id: checkout/full-slot/feedback
    parent: checkout/full-slot
    intent: When a slot is full, 'Buy' is disabled and 'Sold out' is shown.
invariants:
  - id: never-oversell
    applies-to: checkout/**
    intent: Tickets sold for a slot never exceed its capacity.
```

```yaml
# claims for one build
claims: "0.1"
build: legacy-web
subjects:
  - id: checkout/full-slot
    same-as-intent: true
  - id: checkout/full-slot/feedback
    claim: When a slot is full, 'Buy' is hidden.          # mismatch
  - id: checkout/full-slot/waitlist                       # unconstrained
    claim: When a slot is full, a waitlist link is shown.
```

Version fields are always strings (`"0.1"`, never `0.1`).

## What this RFC must define

- The spec file: subjects, `parent`, `intent`, tags, declared vocabulary,
  tolerances, isolation needs and side effects per subject (RFC 0003 relies on
  the last two).
- Invariants: their ID, which subtrees they apply to, and their statement.
- The claims set: the build it belongs to, the spec version it was made
  against, and per subject either its own claim or "same as intent".
- The spec's setting for how recent a `matches` observation must be for a
  subject to count as settled (RFC 0001, States of a subject).
- Everything below.

## Writing statements for agents

Observations are only as deterministic as the statements are unambiguous, so
the format has to make unambiguous statements the easy ones to write. How a
verifier then checks them is RFC 0003's job.

1. **Every statement is checkable as true or false.** Statements describe
   observable state or events, not qualities. Vague qualifiers need a bound.
2. **Stable subject IDs**, so observations can be compared across runs, builds
   and agents.
3. **One level per statement.** Because detail lives in child subjects, a
   verifier never has to decide whether a detailed behaviour "counts as" a
   general one.
4. **Explicit starting state.** Preconditions are stated fully enough that an
   agent can establish them without inventing context.
5. **Bounded time.** Eventual outcomes always carry a bound.
6. **Defined vocabulary.** Domain terms are declared once with a plain-language
   definition.
7. **Explicit tolerances.** What may differ between builds is declared.
8. **Lintable ambiguity.** The validator flags missing bounds, undeclared
   terms, duplicate IDs and cross-level statements before an agent sees them.

## Multi-file trees and the manifest

- **A spec is a set of files.** A root manifest declares the standard version,
  the spec's own version, the product, and its files. A single file stays valid
  for small products.
- **Subject IDs are paths in the tree** (`checkout/full-slot/feedback`). Files
  hold subtrees; a subtree can move between files without changing IDs.
- **Shared vocabulary** lives in shared files.
- **Cross-references use subject IDs only.** No relative paths.

## IDs, tags and selectors

- **Tags**, declared in the spec, for cross-cutting concerns (`core`,
  `release-blocker`).
- **A standard selector syntax** over subtrees (with globs), tags, IDs and
  state, for example: `checkout/** and tag:release-blocker and state:mismatch`.
- **Selection is recorded** in every report, so partial runs are never mistaken
  for full ones and every figure states its denominator.

## Example tables

- A statement may declare an **examples table**: named columns, one row per
  case, placeholders in the text.
- **Each row has a stable ID** and gets its own observation.
- **No logic in tables.** Anything needing logic is a separate subject.

## Versioning

Three versions, never inferred from each other:

1. **Standard version**: which version of this standard a file uses.
2. **Spec version**: the tree and intents' own semver. Removing a subject or
   changing an intent's meaning is breaking; adding subjects or intents is
   minor; rewording is a patch.
3. **Build**: recorded on claims sets and observations, never in the spec.

Claims and observations record the spec version they were made against.
Observations of two builds are comparable per subject only when they share a
spec version.

## Retiring subjects

- A subject can be **retired**, optionally naming what replaced it. Its
  observations stay readable.
- **Subject IDs are never reused.** Retired IDs stay reserved.
- Between versions of the standard: migration notes in `CHANGELOG.md`, an
  upgrade command where the migration is mechanical, and validators that
  accept the previous minor version with warnings.

## Open questions

- The vocabulary itself: field names, file extensions, and schema `$id`s.
  (Proposed in [RFC 0005](0005-vocabulary.md).)
- How a claim says "same as intent". (Proposed in RFC 0005:
  `same-as-intent: true`, resolved against the claims set's spec version.)
- Where a claims set lives by default: in the build's own repository, beside
  the spec, or either.
- The default length of the "recent" window, and whether a subject can
  override the spec's setting. (Settled in RFC 0001: it is a spec setting, not
  a fixed duration, and only a `matches` observation counts.)
