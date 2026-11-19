# RFC 0004: Bootstrapping

- **Status:** Draft
- **Authors:** Project maintainers
- **Created:** 2026-11-11 — split out of RFC 0001
- **Requires:** [RFC 0001](0001-foundation.md), [RFC 0002](0002-spec-and-claims-format.md), [RFC 0003](0003-observations-and-verification.md)

## Summary

Most teams start from a product that has no description. This RFC covers how
to build a tree of claims from an existing build, where candidate intents are
kept until a human confirms them, how mismatches are reconciled into work, and
the reference agent skills that do this.

## The process

Agents can observe
behaviour; they cannot tell what anyone wanted. So bootstrapping produces
**claims first**, and intents are confirmed separately:

1. **Observe.** Agents drive the product and record observations.
2. **Claim.** Observations become a tree of claims. Everything starts
   unconstrained.
3. **Gather candidate intents** from where intent is already written down:
   stories, tickets, docs, designs, support conversations. These are kept
   outside the spec, separate from the claims, and each carries its source.
4. **Compare.** Where a candidate intent and a claim say the same thing, a
   human confirms, ideally high in the tree. Where they differ, you have found
   a bug or a gap on day one.
5. **Leave the rest.** Many leaves stay claim-only for good. That is fine.

## Constraints on the format and tooling

1. **Claims are grounded.** A claim states what the build was seen to do,
   quirks included. Anything an agent can't back with an observation is not a
   claim.
2. **Intents are never generated into existence.** An agent may propose a
   candidate intent with its source attached; it only becomes an intent when a
   person confirms it ([RFC 0008](0008-confirming-on-instruction.md)). Copying every claim into an intent is exactly the golden
   master trap.
3. **Candidate intents don't belong in the spec.** They live outside it, each
   with its source, and enter the spec only when a person confirms them. An
   intent in the spec has no `draft` status: a draft intent would be a way for
   a claim to become an intent without a real confirmation.
4. **Provenance is kept separate.** Claims and candidate intents may carry
   where they came from (build, revision, document, ticket) in their own
   field, never in the statement text. Once a candidate is confirmed, its
   source can stay with the intent as a reference
   ([RFC 0009](0009-references.md)).
5. **Canonical form.** A canonical ordering, formatting and ID derivation, so
   two bootstrap runs over the same build produce near-identical trees.
6. **Merge, don't overwrite.** Re-running keeps subject IDs and confirmed
   intents, updates claims, and flags subjects whose claims no longer match
   any observation.
7. **Leakage lint.** The validator flags implementation detail in statements:
   code-style identifiers, HTTP methods and paths, CSS selectors, SQL, file
   paths.
8. **Round trip.** A tree of claims built from a build should be backed by
   fresh observations of that same build. Checking this is the cheapest
   measure of how reliable a bootstrap was.

## Reconciling mismatches

Reconciling applies RFC 0001's mismatch table to the latest observations:

- A mismatch where the build matches the claim is an **improvement** to build.
- A mismatch where the build matches the intent is a **stale claim**; the
  claim is updated.
- A mismatch where the build matches neither is a **bug**, or a gap in our
  understanding.

Reconciling keeps claims current. It never confirms an intent and never turns
a claim into one.

## Reference agent skills

The repository ships non-normative, vendor-neutral reference skills, versioned
with the spec:

- **bootstrap**: build a tree of claims from an existing build, and gather
  candidate intents from linked sources;
- **observe**: check statements against a build and produce a conforming
  observation report (its rules are RFC 0003's);
- **reconcile**: read mismatches into improvements, stale claims and bugs, and
  keep claims current. It never confirms intents.

[RFC 0008](0008-confirming-on-instruction.md) adds **explain**, **change** and
**build**, for understanding the product and carrying a change through to a
verified build.

## Open questions

- How candidate intents are stored outside the spec before confirmation:
  format, location, and how each one's source is recorded. (Settled in RFC
  0001: they don't belong in the spec.)
- The canonical ordering, formatting and ID derivation that make two bootstrap
  runs produce near-identical trees.
- How a reconcile run reports its readings: as a separate output, or as part
  of an observation report.
