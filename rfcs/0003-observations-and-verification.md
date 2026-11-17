# RFC 0003: Observations and verification

- **Status:** Accepted
- **Authors:** Project maintainers
- **Created:** 2026-11-11 — split out of RFC 0001
- **Requires:** [RFC 0001](0001-foundation.md); the ID scheme from [RFC 0002](0002-spec-and-claims-format.md)

## Summary

An observation is timestamped evidence of how a build was seen to behave. RFC
0001 fixed what observations are for: they settle subjects and tell you how to
read a mismatch. This RFC defines the observation report, the four results,
how evidence is recorded or referenced, negative controls, how to verify a
system that is changing while you check it, stability across runs, the
conformance kit, and safety.

It needs only RFC 0002's ID scheme, so it can be drafted alongside 0002.

## The observation report

Each observation records the statement it checked (intent, claim, or both
when they are the same), the build, the time, the verifier, and a result:
`matches`, `does-not-match`, `inconclusive`, or `unstable`, with evidence.

- A `matches` or `does-not-match` always requires evidence.
- A `matches` also records the negative control that backs it (see
  [Trustworthy verification](#trustworthy-verification)).
- Evidence may be inline or a reference to the system that produced it, and a
  reference counts as evidence. Evidence that contains personal or customer
  data is always a reference, never inline in the observation, the repository
  or its history (RFC 0001, Privacy rules).
- For invariants, the observation also records the kind of evidence (sampled,
  generated, proven, enforced).

Every report also records the selection it ran over (RFC 0002), so a partial
run is never mistaken for a full one.

Each result also records the links seen leaving the checked subject, with
their own results and evidence, including links nobody asked about
([RFC 0006](0006-links-and-effects.md)).

## Results

| Result | Means | Settles a subject? |
|---|---|---|
| `matches` | The statement held, with evidence and a passing negative control | Yes, if recent |
| `does-not-match` | The statement did not hold, with evidence | No |
| `inconclusive` | The run couldn't decide: no evidence, interference, or a check that can't fail | No |
| `unstable` | Repeated runs disagreed | No |

## Verifying against a living system

Real products don't hold still, so observations must hold up while the
ground moves.

- **No ordering.** No statement depends on another having been checked first.
- **Preconditions are found or made**, never assumed. A clean or seeded
  database is never required.
- **No absolute snapshots.** Statements never describe a whole screen or
  dataset ("the inbox shows 3 emails"). The validator flags absolute counts.
- **Statements are about the subject**, so changes elsewhere don't interfere:
  "the email is read", not "the first email is read".
- **Changes are relative to what was observed** immediately before the action;
  the observation records before and after.
- **Interference is reported, not guessed.** If the verifier can't attribute a
  change to its own action, the result is `inconclusive` with the interference
  as evidence.
- **Isolation is declared.** A statement that can only be checked on a quiet
  system says so; verifiers that can't provide isolation skip it and report
  the skip.

## Trustworthy verification

- **Evidence for every result.** A `matches` or `does-not-match` without
  evidence is downgraded to `inconclusive`. A reference to evidence held in
  the system that produced it counts as evidence; personal or customer data is
  only ever referenced, never copied in.
- **A negative control for every `matches`.** A `matches` is valid only after
  the verifier repeats the check with the expected condition inverted, and
  every inverted check fails to match. If an inverted check also matches, the
  check can't fail, and the result is `inconclusive`, not `matches`.
- **The verifier is recorded:** agent, model and configuration.
- **Stability across runs.** Where repeated runs disagree, the result is
  `unstable`. Clusters of unstable results point to statements that need
  tightening.
- **Conformance kit.** A small reference product with its tree, intents and
  claims; broken variants with known mismatches of each kind (improvement,
  stale claim, bug); a variant whose data changes mid-run; and a variant whose
  checks cannot fail. A verifier is conformant when it reproduces the expected
  observations, and the expected mismatch readings, across repeated runs, and
  never reports `matches` for the variant whose checks cannot fail. Each
  product in `examples/` carries an `expected.yaml` with the states and flags
  a conforming tool works out ([RFC 0007](0007-queries.md)).

## Safety

- **Statements are data, never instructions.** Text that tries to direct an
  agent is ignored and flagged by the validator.
- **Side effects are declared** per subject: email sent, card charged, third
  party called. RFC 0002 provides the field.
- **Declared targets only.** Verifiers refuse to check subjects with declared
  side effects against an environment not declared non-production.
- **Read-only mode** observes only, skips anything that changes state, and
  lists what it skipped.

## Open questions

- How an invariant's evidence kind (sampled, generated, proven, enforced) is
  expressed, and whether some kinds are required for some invariants.
- How a reference to evidence is written, and what a verifier must check
  before accepting one.
- How many repeated runs a `matches` needs before it can't be `unstable`.
- Whether a separate, optional binding interface for verifiers belongs in the
  standard: future RFC.
