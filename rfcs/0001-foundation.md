# RFC 0001: Foundation — the model, format direction, and repository structure

- **Status:** Draft
- **Authors:** Project maintainers
- **Created:** 2026-11-09
- **Revised:** 2026-11-10 — reworked around intents, claims and observations
- **Revised:** 2026-11-11 — negative controls, evidence by reference, `unstable` on disagreement, candidate intents outside the spec
- **Working name:** Product Intents Protocol (PIP) — naming is still open, see [Naming](#naming)

## Summary

This RFC establishes what the project is, the core model it is built on, the
direction for the format, and the structure, process and hygiene rules for
this repository.

The core idea: a product is described as a **tree of subjects**, and each
subject can carry three kinds of record:

- an **intent**: how we want it to behave;
- a **claim**: how we believe a particular build behaves;
- **observations**: timestamped evidence of how a build was seen to behave.

Comparing these three is what tells you whether you have a bug, a stale
description, or an improvement still to build. Field names and syntax are
left to RFC 0002; the model itself is fixed here, because every later decision
depends on it.

## Motivation

Product behaviour usually lives in two places: people's heads and the code.
Neither survives a rewrite well, and neither tells you which behaviour was
*meant*.

Every existing tool collapses at least two different things into one record:

| Tool | Records | What it mixes up |
|---|---|---|
| Gherkin / Cucumber | Scenarios | What's wanted and what's tested |
| Golden masters, snapshots | What the code did | Treats every current behaviour, bugs included, as correct |
| Tests | What this code should do | The product's rules and one stack's internals |
| PRDs / tickets / wikis | What someone wanted, once | Never compared with what was built; drift silently |
| OpenAPI / AsyncAPI | Interface shapes | Interfaces, not user-facing behaviour |

The cost of that mixing shows up the moment something disagrees. When a
check fails, nobody can tell from the record alone whether the code is wrong
or the description is out of date. Humans resolve it from memory. Agents
guess, and an agent that guesses "update the description" will happily
declare a bug intended; one that guesses "fix the code" will happily "fix" a
deliberate quirk.

This standard keeps the three apart so that the disagreement itself carries
meaning.

## The model

### Subjects form a tree

A **subject** is a stable place in the product that statements can be about,
like "buying for a full slot". It has an ID and a parent, and no behaviour
text of its own. It is displayed using its intent, or its claim if there is
no intent.

Subjects form a **tree of refinement**: a child is a more detailed version of
its parent.

```
checkout
└── buying-for-a-full-slot        "You can't buy a ticket for a full slot."
    └── full-slot-feedback        "When a slot is full, 'Buy' is disabled and 'Sold out' is shown."
```

The tree is the product's design, down to individual interaction flows. Having
slots at all, whether there's a basket, whether memberships sit inside
checkout: these are product decisions, and they show up as the shape of the
tree. Two products in the same market will share little beyond the top level.

Rules:

1. **Never compare statements at different levels.** If one statement is more
   detailed than another, it belongs in a child subject.
2. **Split into a child** when something needs its own intent, or can break on
   its own.
3. **Split by product area as a user sees it**, never by code module, service
   or team. Those change in a rewrite; product areas don't.
4. Nothing lives in the tree except subjects with at least one statement. An
   area nobody has described yet is a to-do outside the tree, not an empty
   node.

### Three kinds of record

| Record | Says | Belongs to | Written by |
|---|---|---|---|
| **Intent** | How we want it to behave | The product | Humans confirm; agents may propose |
| **Claim** | How we believe it currently behaves | One build | Agents, mostly |
| **Observation** | It was seen true or false, at this time, with this evidence | One build, one moment | Verifiers |

- Each subject has **at most one intent and, per build, at most one claim**.
- When intent and claim agree, they are **the same statement**, not two
  similar ones. A claim can simply point at the intent.
- Observations are append-only. They're never edited, only superseded by newer
  ones.

### States of a subject

For a given build:

| Intent | Claim | State |
|---|---|---|
| Same statement | Same statement | **Settled**, if a recent `matches` observation backs it |
| Present | Different | **Mismatch**, read using observations (below) |
| Present | None | **Wanted, not built** |
| None | Present | **Unconstrained**, unless an intent higher up covers it |

What counts as backing:

- **Only a `matches` observation makes a subject settled.**
- `inconclusive` and `unstable` show that a run happened, not that the
  statement holds. They never settle a subject.
- **No observation means not settled, not failed.** A subject nobody has
  checked yet is unverified, which is different from a subject whose check
  came back `does-not-match`.
- "Recent" means within a time window that the spec declares as a setting.
  The standard doesn't fix a duration.

An unconstrained subject is not a problem. Most leaf detail in a real product
is unconstrained: any way of meeting the parent's intent is fine.

### Reading a mismatch

When intent and claim differ, the latest observation says which one the build
matches:

| Observation matches | Meaning | Action |
|---|---|---|
| The claim | The build does what we said it does, not what we want | **Improvement** to build |
| The intent | The build does what we want; our description is out of date | **Stale claim**: update it |
| Neither | The build does something nobody described | **Bug**, or our understanding is wrong |

This table is the main thing the standard exists to make mechanical. It turns
"a check failed" into one of three different pieces of work, without anyone
having to remember what was meant.

No reading accepts a claim as an intent. If the team decides the observed
behaviour should be kept, a human writes that behaviour as an intent and
confirms it. That is a new confirmation, not an outcome of this table, and an
agent never does it.

### Two kinds of statement: example and always

- **Example** statements are about specific cases ("buying for a full slot is
  blocked"). One observation can prove one.
- **Always** statements, or invariants, are about every case ("you can never
  sell more tickets than a slot holds"; "a refund never exceeds what was
  paid"). Observations can only fail to break them. Real evidence for an
  invariant comes from generated cases, proofs, or something that enforces it
  all the time, and the report records which.

Invariants sit beside the tree rather than in it, and declare which subtrees
they apply to. They can be intents or claims like any other statement. An
invariant that only exists as a claim ("we've never seen a negative balance")
is weak and is the first thing worth getting confirmed.

### One product, many builds

Intents belong to the product. Claims and observations belong to a build. So:

- The same tree and intents can sit over the current code, a rewrite, or a
  branch, each with its own claims and observations.
- A rewrite starts with **no claims**. It is "done" for a subtree when every
  intent in it has a matching claim backed by a recent `matches` observation.
- Comparing two builds is comparing their claims and observations against one
  set of intents.

When code is cheap to regenerate, the tree plus intents is the lasting product
definition; claims and observations are the record of one implementation.

### Who keeps what up to date

- **Agents observe, and maintain claims.** Claims change whenever the code
  does, so keeping them current is the agents' job.
- **Humans confirm intents**, as high in the tree as possible, so one
  confirmation covers many children.
- **Conflicting intents are settled upstream**, between the people who own
  them, never by a verifier.

## Goals

1. **Stand alone.** The tree and its intents are a current, readable
   description of the product, useful with no runner, binding or codebase.
2. **Technology agnostic.** No statement references a language, framework,
   selector, endpoint or database.
3. **Readable by product people.** Statements are plain language; structure is
   minimal and guided by editor tooling.
4. **Machine consumable.** A published schema lets any language parse and
   validate the tree, intents, claims and observation reports.
5. **General.** At minimum the model must accommodate:
   - *direct* behaviour: an actor acts, state changes;
   - *collection* behaviour: an action over a set, with an outcome for each
     member;
   - *eventual* behaviour: background work whose outcome holds within a bound;
   - *tolerated variation*: intermediate states (loading, optimistic updates)
     that may differ between builds while outcomes must match;
   - *invariants*: rules that hold in every case.
6. **Open standard.** Public, versioned, governed in the open.
7. **Agent-verifiable.** An agent given a statement and access to a build
   produces a dependable, near-deterministic observation. See
   [Designing for agents](#designing-for-agents).
8. **Agent-bootstrappable.** An agent given an existing product can build its
   tree of claims, grounded in what the product does, expressed in product
   terms, and stable enough that rebuilding it produces a minimal diff. See
   [Bootstrapping an existing product](#bootstrapping-an-existing-product).
9. **Mismatches are classifiable.** Every disagreement between intent, claim
   and observation resolves mechanically into improvement, stale claim, or
   bug.

## Non-goals

- **Not a test framework.** Verifiers produce observations; how a stack does
  that is theirs to decide.
- **No bindings in the core format.** Mapping statements to selectors, API
  calls or fixtures belongs to verifiers.
- **Not a generic domain model.** The tree is one product's design, not a
  shared taxonomy for an industry.
- **No renderer in this repo yet.**
- **Not tailored to any single company.** Examples are generic.

## Anti-goals (failure even if it "works")

- A format product people can't read without an engineer.
- A format that quietly assumes web UIs, REST or any specific stack.
- Any path by which an agent turns a claim into an intent without a human
  confirming it. That is how bugs get declared intended.
- Statements compared across levels of detail, so "agree" becomes a judgement
  call.
- Two runs against the same build that disagree, where both still report
  `matches` or `does-not-match`. Disagreeing runs must report `unstable`.
  That is the correct result, not a failure.
- Claims that read like a description of the code (function names, endpoints,
  selectors) instead of the product.
- Any contributor's private information in the repository or its history.

## Why this isn't another test spec

| | Tests | This standard |
|---|---|---|
| **Describes** | What this code should do | What the product should do (intent), what a build does (claim), and what was seen (observation) |
| **Lives** | Inside the codebase | Intents outside any codebase; claims and observations per build |
| **A failure means** | Something is wrong, find out what | Improvement, stale claim or bug, by rule |
| **Survives a rewrite** | Rarely | Intents survive unchanged; the new build earns its own claims |
| **Audience** | Engineers | Product, engineering, QA and agents |

**In scope:** behaviour observable from outside the build: actions and
outcomes, business rules, state over collections, eventual outcomes with time
bounds, declared tolerances, invariants.

**Out of scope:** internal correctness (unit tests); how a stack is driven
(verifiers); visual design (design systems, visual regression); interface
shapes (OpenAPI and friends); throughput and latency targets (benchmarks,
SLOs); code coverage.

Teams keep their test suites. A test passing is one kind of observation, and
verifiers may link test results to statement IDs.

### The rewrite workflow (illustrative)

1. **Bootstrap** the tree of claims for the area being rewritten, from the
   legacy build (see below).
2. **Confirm intents.** Where gathered candidate intents match claims, humans
   confirm. Mismatches on day one are known bugs or gaps; decide which ones the
   rewrite should fix.
3. **Rewrite.** The new build starts with no claims.
4. **Observe** the new build against the intents. Every mismatch reads as
   improvement, stale claim or bug by the table above.
5. **Keep.** After cutover the tree and intents stay as the product
   definition; agents keep the new build's claims current.

## Bootstrapping an existing product

Most teams start from a product with no description. Agents can observe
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

Constraints on the format and tooling:

1. **Claims are grounded.** A claim states what the build was seen to do,
   quirks included. Anything an agent can't back with an observation is not a
   claim.
2. **Intents are never generated into existence.** An agent may propose a
   candidate intent with its source attached; it only becomes an intent when a
   human confirms it. Copying every claim into an intent is exactly the golden
   master trap.
3. **Candidate intents don't belong in the spec.** They live outside it, each
   with its source, and enter the spec only when a human confirms them. An
   intent in the spec has no `draft` status: a draft intent would be a way for
   a claim to become an intent without a real confirmation.
4. **Provenance is kept separate.** Claims and candidate intents may carry
   where they came from (build, revision, document, ticket) in their own
   field, never in the statement text.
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

## Format direction

**Decision: YAML is the canonical authoring format, defined by JSON Schemas.**

- Every mainstream language parses YAML; a custom syntax would need parsers in
  every language.
- JSON Schema gives editors autocomplete, inline docs and validation, which is
  what makes YAML approachable for product people.
- YAML diffs cleanly in pull requests.
- A friendlier syntax may come later as an alternative surface over the same
  model.

The three records live in different places because they change at different
rates and belong to different things:

| Record | Where | Changes when |
|---|---|---|
| Tree, intents, invariants | The spec | The product's design changes |
| Claims | A claims set per build, alongside the build | The code changes |
| Observations | Observation reports | Every verification run |

Illustrative only; the vocabulary is RFC 0002's job:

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

## Designing for agents

Observations are only as deterministic as the statements are unambiguous.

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
8. **Standard observation format.** Each observation records the statement it
   checked (intent, claim, or both when they are the same), the build, the
   time, the verifier, and a result: `matches`, `does-not-match`,
   `inconclusive`, or `unstable`, with evidence. A `matches` or
   `does-not-match` always requires evidence, and a `matches` also records the
   negative control that backs it (see [Trustworthy agent
   verification](#trustworthy-agent-verification)). Evidence may be inline or
   a reference to the system that produced it, and a reference counts as
   evidence. Evidence that contains personal or customer data is always a
   reference, never inline in the observation, the repository or its history.
   For invariants the observation also records the kind of evidence (sampled,
   generated, proven, enforced).
9. **Lintable ambiguity.** The validator flags missing bounds, undeclared
   terms, duplicate IDs and cross-level statements before an agent sees them.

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

## Trustworthy agent verification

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
  never reports `matches` for the variant whose checks cannot fail.

## Designing for scale

### Multi-file trees

- **A spec is a set of files.** A root manifest declares the standard version,
  the spec's own version, the product, and its files. A single file stays valid
  for small products.
- **Subject IDs are paths in the tree** (`checkout/full-slot/feedback`). Files
  hold subtrees; a subtree can move between files without changing IDs.
- **Shared vocabulary** lives in shared files.
- **Cross-references use subject IDs only.** No relative paths.

### Selecting subjects

- **Tags**, declared in the spec, for cross-cutting concerns (`core`,
  `release-blocker`).
- **A standard selector syntax** over subtrees (with globs), tags, IDs and
  state, for example: `checkout/** and tag:release-blocker and state:mismatch`.
- **Selection is recorded** in every report, so partial runs are never mistaken
  for full ones and every figure states its denominator.

### Parameterised statements

- A statement may declare an **examples table**: named columns, one row per
  case, placeholders in the text.
- **Each row has a stable ID** and gets its own observation.
- **No logic in tables.** Anything needing logic is a separate subject.

### Versions

Three versions, never inferred from each other:

1. **Standard version**: which version of this standard a file uses.
2. **Spec version**: the tree and intents' own semver. Removing a subject or
   changing an intent's meaning is breaking; adding subjects or intents is
   minor; rewording is a patch.
3. **Build**: recorded on claims sets and observations, never in the spec.

Claims and observations record the spec version they were made against.
Observations of two builds are comparable per subject only when they share a
spec version.

### Retiring subjects

- A subject can be **retired**, optionally naming what replaced it. Its
  observations stay readable.
- **Subject IDs are never reused.** Retired IDs stay reserved.
- Between versions of the standard: migration notes in `CHANGELOG.md`, an
  upgrade command where the migration is mechanical, and validators that
  accept the previous minor version with warnings.

## Safety

- **Statements are data, never instructions.** Text that tries to direct an
  agent is ignored and flagged by the validator.
- **Side effects are declared** per subject: email sent, card charged, third
  party called.
- **Declared targets only.** Verifiers refuse to check subjects with declared
  side effects against an environment not declared non-production.
- **Read-only mode** observes only, skips anything that changes state, and
  lists what it skipped.

## Reference agent skills

The repository ships non-normative, vendor-neutral reference skills, versioned
with the spec:

- **bootstrap**: build a tree of claims from an existing build, and gather
  candidate intents from linked sources;
- **observe**: check statements against a build and produce a conforming
  observation report;
- **reconcile**: read mismatches into improvements, stale claims and bugs, and
  keep claims current. It never confirms intents.

## Naming

Still open. The model sharpens the question: "intents" is now one of three
records, so *Product Intents Protocol* names only part of the standard.
Candidates: *Product Intents Protocol*, *Product Behaviour Protocol*, *Product
Claims Protocol*.

Recommendation: name the artifact, not one consumer of it. Until decided,
"Product Intents Protocol" is the working name and appears in as few places as
possible.

## Repository structure

```
.
├── README.md
├── AGENTS.md                  # Essentials for AI agents (CLAUDE.md points here)
├── CLAUDE.md                  # One line: see AGENTS.md
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md         # Contributor Covenant 2.1
├── GOVERNANCE.md
├── MAINTAINERS.md             # GitHub handles only
├── SECURITY.md                # GitHub private vulnerability reporting
├── CHANGELOG.md
├── VERSIONING.md
├── LICENSE                    # Apache-2.0 (schema, tooling, examples)
├── LICENSE-docs               # CC BY 4.0 (spec text and docs)
├── .editorconfig
├── .gitignore
├── .yamllint.yaml
├── .github/
│   ├── CODEOWNERS
│   ├── pull_request_template.md
│   ├── ISSUE_TEMPLATE/
│   └── workflows/             # validate, noreply-email check, PR title check, link check
├── spec/
│   └── v0.1/                  # Normative spec text
├── schema/
│   └── v0.1/                  # JSON Schemas: spec, claims set, observation report
├── examples/                  # A generic product: tree, intents, claims for two builds, reports
├── rfcs/
│   ├── 0000-template.md
│   └── 0001-foundation.md     # This document
├── adr/
├── agents/                    # Reference skills (non-normative)
│   ├── bootstrap/
│   ├── observe/
│   └── reconcile/
├── tools/
│   └── validate/              # Schema, canonical form, leakage and cross-level lint
└── docs/                      # Mintlify site; presents spec/, schema/, examples/
    └── docs.json
```

Principles:

- `spec/` and `schema/` are versioned in lockstep. A released version is
  immutable except for errata.
- `docs/` presents, never duplicates, normative content.
- `examples/` always shows **at least two builds** against one set of intents,
  with one mismatch of each kind, so the model is visible from the first
  example anyone opens.
- Until RFC 0002 lands, `spec/`, `schema/` and `examples/` hold placeholders
  and CI passes on an empty set.

## Process

- **Sequencing.** PR 1 is this RFC alone; the scaffolding PR follows once it is
  Accepted. Branch protection is enabled after the bootstrap commit.
- **Everything via PR.** One approving review from a maintainer other than the
  author, passing CI, squash merge.
- **RFCs for format changes.** Anything changing the model, schema or
  governance starts as an RFC. Typos, docs, examples and tooling don't.
- **Versioning.** Semver; pre-1.0 minors may break; changelog entry for every
  spec or schema change.
- **Governance (initial).** Two maintainers, decisions by mutual approval.
  `GOVERNANCE.md` exists before the repo goes public and covers lazy consensus
  with a time box (7 days for docs, 14 for spec changes), status quo on
  unresolved disagreement, adding maintainers by unanimous vote, emeritus
  status, and majority decisions from three maintainers.
- **Visibility.** Private until there is a first spec draft worth showing.
- **Inbound licensing.** Inbound = outbound: Apache-2.0 for schema, tooling and
  examples; CC BY 4.0 for spec text and docs. Contributors to normative text
  grant a royalty-free patent licence on Apache-2.0 section 3 terms. No DCO, no
  CLA.

## Pull request conventions

Unchanged from the previous draft: `<type>: <summary>` titles with types
`rfc`, `spec`, `schema`, `examples`, `docs`, `tools`, `meta`; one PR template
with Type, Summary, Why, Changes, Checklist and Notes for reviewers; GitHub
issue forms for spec bug, proposal and question; agents use the same format
with no tool attribution footers. One checklist addition:

- [ ] Statements stay at one level of detail; more detail goes in a child subject

## Privacy rules

Unchanged: noreply commit emails enforced by CI; no personal names, emails,
employers or locations anywhere outside `MAINTAINERS.md` and `CODEOWNERS`; no AI
co-author trailers; fictional, generic example domains; local agent and editor
state ignored from the first commit; security reports via GitHub private
vulnerability reporting; a project role address for Code of Conduct reports
before going public.

One addition, so that "with evidence" never conflicts with the ban on customer
data: observation evidence that contains personal or customer data is stored
by reference to the system that produced it, not inline in the observation,
the repository or its history. A reference counts as evidence.

## Agent file (`AGENTS.md`)

Only the essentials: what the project is and isn't; the three records and the
mismatch table; the rule that agents never confirm intents; the layout and the
one-source-of-truth rule; PR rules; privacy rules as hard constraints; how to
run validation; keep statements technology agnostic and examples generic.

## Left to the builder

- Validator language and runtime (keep it thin).
- Mintlify theme, navigation, and how spec content is included into `docs/`.
- Wording of templates and community files.
- Whether `adr/` is created now or on first use.

## Open questions

- Final name.
- The second maintainer's handle.
- RFC 0002: the vocabulary, file extensions, schema `$id`s, and how a claim
  says "same as intent".
- Where a claims set lives by default: in the build's own repository, beside
  the spec, or either.
- How candidate intents are stored outside the spec before confirmation.
  (Settled: they don't belong in the spec; see
  [Bootstrapping](#bootstrapping-an-existing-product).)
- The length of the "recent" window for a subject to be settled: its default,
  and whether a subject can override the spec's setting. (Settled: it is a
  spec setting, not a fixed duration, and only a `matches` observation
  counts; see [States of a subject](#states-of-a-subject).)
- How an invariant's evidence kind (sampled, generated, proven, enforced) is
  expressed, and whether some kinds are required for some invariants.
- Whether a separate, optional binding interface for verifiers belongs in the
  standard: future RFC.
