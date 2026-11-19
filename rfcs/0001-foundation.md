# RFC 0001: Foundation — the model, format direction, and repository structure

- **Status:** Accepted
- **Authors:** Project maintainers
- **Created:** 2026-11-09
- **Revised:** 2026-11-10 — reworked around intents, claims and observations
- **Revised:** 2026-11-11 — negative controls, evidence by reference, `unstable` on disagreement, candidate intents outside the spec
- **Revised:** 2026-11-11 — split into RFCs 0001–0004; this RFC keeps the foundation only
- **Amended by:** [RFC 0006](0006-links-and-effects.md) — links between subjects
- **Name:** Product Map Protocol, see [Naming](#naming)

## Summary

This RFC establishes what the project is, the core model it is built on, the
direction for the format, and the structure, process, governance and privacy
rules for this repository. The detail that builds on it is split into three
follow-up RFCs; see [How the RFCs fit together](#how-the-rfcs-fit-together).

The core idea: a product is described as a **tree of subjects**, and each
subject can carry three kinds of record:

- an **intent**: how we want it to behave;
- a **claim**: how we believe a particular build behaves;
- **observations**: timestamped evidence of how a build was seen to behave.

Comparing these three is what tells you whether you have a bug, a stale
description, or an improvement still to build. Field names and syntax are
left to RFC 0002; the model itself is fixed here, because every later decision
depends on it.

## How the RFCs fit together

| RFC | Covers | Unblocks |
|---|---|---|
| **0001 Foundation** (this RFC) | Purpose, the model, goals and constraints, YAML + JSON Schema, repo structure, process, governance, privacy | The scaffolding PR |
| **[0002 Spec and claims format](0002-spec-and-claims-format.md)** | Vocabulary for the tree, intents, invariants and claims sets; IDs, tags, selectors, example tables, manifest, versioning, retiring subjects | The schema and examples |
| **[0003 Observations and verification](0003-observations-and-verification.md)** | Report format, results, evidence and references, negative controls, verifying a system that's changing while you check it, stability across runs, the conformance kit, safety | Verifiers and the observe skill |
| **[0004 Bootstrapping](0004-bootstrapping.md)** | Claims from an existing build, storing candidate intents, reconciling mismatches, reference skills | The bootstrap and reconcile skills |
| **[0005 Vocabulary](0005-vocabulary.md)** | Terms, field names, value formats, file extensions, schema `$id`s, how a claim says "same as intent" | The schemas |
| **[0006 Links and effects](0006-links-and-effects.md)** | Typed links between subjects, effects, downstream, flags for unaccounted effects | Links in the schemas, the library and the visualiser |
| **[0007 Queries](0007-queries.md)** | The questions any tool can ask of a definition, the shape of each answer, and how they're offered over MCP | Interchangeable tools and agents |
| **[0008 Confirming on a person's instruction](0008-confirming-on-instruction.md)** | When an agent may write an intent, and the reference skills for the life of a change | Changes described to an agent in conversation |
| **[0009 References](0009-references.md)** | Links from an intent to where it's also written down or shown: designs, tickets, documentation | Designs shown beside intents |
| **[0010 Queries and reports over HTTP](0010-queries-and-reports-over-http.md)** | A product's address, the queries over HTTPS, finding the parts behind a link, recording reports | Integrations built by other software |
| **[0011 Revisions](0011-revisions.md)** | Which revision of a build a claims set or report describes, and states worked out at one revision | Knowing what was true on which code |

0002 and 0003 can be drafted in parallel: 0003 only needs 0002's ID scheme.
0004 builds on both. 0005 names what 0002 and 0003 describe. 0006 adds links
across the tree. 0007 defines the questions tools ask of all of it. 0008 sets
when an agent may write an intent for a person. 0009 points intents at the
designs and documents behind them. 0010 lets other software reach all of it over
the network. 0011 ties claims and observations to the code they were about.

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

### Links between subjects

The tree says how behaviour refines into detail. **Links** say how subjects
connect across it: one step leads to another, an action triggers an email,
a cancellation changes a balance. Links are records like statements:
intended in the spec, claimed per build, observed in reports. Following a
subject's links shows what's downstream of it, which is how a change is
checked for effects it doesn't account for. [RFC 0006](0006-links-and-effects.md)
defines them.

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
   produces a dependable, near-deterministic observation. See RFC 0002 for
   how statements are written and RFC 0003 for how they are checked.
8. **Agent-bootstrappable.** An agent given an existing product can build its
   tree of claims, grounded in what the product does, expressed in product
   terms, and stable enough that rebuilding it produces a minimal diff. See
   RFC 0004.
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
- **No format features for one tool.** A reference visualiser may live in
  this repository, as a consumer of the standard. It never adds fields of
  its own, and no presentation data goes in spec files.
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
   legacy build (see RFC 0004).
2. **Confirm intents.** Where gathered candidate intents match claims, humans
   confirm. Mismatches on day one are known bugs or gaps; decide which ones the
   rewrite should fix.
3. **Rewrite.** The new build starts with no claims.
4. **Observe** the new build against the intents. Every mismatch reads as
   improvement, stale claim or bug by the table above.
5. **Keep.** After cutover the tree and intents stay as the product
   definition; agents keep the new build's claims current.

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

The vocabulary for the spec and claims sets is RFC 0002's job; the
observation report format is RFC 0003's.

## Naming

The standard is the **Product Map Protocol**. The name says what a consumer
gets: a map of the product, its parts and how they connect, with where each
part stands, that any tool can query. "Intents" is one of three records, so
the earlier working name, *Product Intents Protocol*, named only part of it.
"Protocol" holds since RFC 0010 gave the standard a network interface. The
reference tool is `pmpviz`.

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
├── conformance/
│   └── v0.1/                  # Schema fixtures and findings cases a conforming tool must read correctly
├── rfcs/
│   ├── 0000-template.md
│   ├── 0001-foundation.md     # This document
│   ├── 0002-spec-and-claims-format.md
│   ├── 0003-observations-and-verification.md
│   ├── 0004-bootstrapping.md
│   ├── 0005-vocabulary.md
│   ├── 0006-links-and-effects.md
│   ├── 0007-queries.md
│   └── 0008-confirming-on-instruction.md
├── adr/
├── agents/                    # Reference skills (non-normative), packaged as a plugin
│   └── skills/                # bootstrap, explain, change, build, observe, reconcile
├── tools/                     # TypeScript, run by Node with no build step
│   ├── core/                  # Loading, the link graph, states, flags and lints
│   └── pmpviz/                # The pmpviz command: visualizer, checks, diffs, queries, MCP
└── site/                      # The website; presents spec/, rfcs/ and examples/
```

Principles:

- `spec/` and `schema/` are versioned in lockstep. A released version is
  immutable except for errata.
- `site/` presents, never duplicates, normative content.
- `examples/` always shows **at least two builds** against one set of intents,
  with one mismatch of each kind, so the model is visible from the first
  example anyone opens.
- Every tool reads files through `tools/core`, so they all apply the
  standard's rules the same way.
- `spec/` and `agents/` hold placeholders until their content is written.

## Process

- **Sequencing.** The scaffolding PR follows once this RFC is Accepted; it
  does not wait for RFCs 0002–0004. The schema and examples follow 0002,
  verifiers and the observe skill follow 0003, and the bootstrap and reconcile
  skills follow 0004. Branch protection is enabled after the bootstrap commit.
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
the repository or its history. A reference counts as evidence. RFC 0003
defines how references are recorded.

## Agent file (`AGENTS.md`)

Only the essentials: what the project is and isn't; the three records and the
mismatch table; the rule that agents never decide intents; the layout and the
one-source-of-truth rule; PR rules; privacy rules as hard constraints; how to
run validation; keep statements technology agnostic and examples generic.

## Left to the builder

- Validator language and runtime (keep it thin).
- The website's theme and navigation, and how spec content is included into `site/`.
- Wording of templates and community files.
- Whether `adr/` is created now or on first use.

## Open questions

- Final name.
- The second maintainer's handle.

Open questions about the format, verification and bootstrapping now live in
RFCs 0002, 0003 and 0004.
