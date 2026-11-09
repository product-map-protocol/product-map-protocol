# RFC 0001: Foundation — purpose, format direction, and repository structure

- **Status:** Draft
- **Authors:** Project maintainers
- **Created:** 2026-11-09
- **Working name:** Product Intents Protocol (PIP) — naming is still open, see [Naming](#naming)

## Summary

This RFC establishes what the project is, the direction for the spec format,
and the structure, process, and hygiene rules for this repository. It is the
document the first scaffolding PR will be built from. It deliberately does
**not** define the full spec vocabulary; that is RFC 0002.

## Motivation

Product behaviour usually lives in two places: people's heads and the code.
Neither survives a major rewrite well. When a team replaces an API, a UI, or a
whole vertical, there is no authoritative, technology-neutral description of
what the product *does* that both the old and new implementation can be held
against.

Existing tools each cover part of this:

| Tool | Good at | Gap |
|---|---|---|
| Gherkin / Cucumber | Readable scenarios | Tied to test execution; loosely structured; hard to render or analyse |
| OpenAPI / AsyncAPI | Precise interface contracts | Describes interfaces, not user-facing behaviour |
| Statecharts (SCXML, XState) | Precise state behaviour | Unfriendly to product people; implementation-shaped |
| PRDs / wikis | Rich context | Unstructured; drift silently; not machine-consumable |

The protocol fills the gap between these: **a structured, human-readable,
technology-agnostic description of product behaviour** that product people can
read and write, and that machines can validate, render, and verify against.

## Goals

1. **Stand alone.** A spec file is a current, authoritative description of
   behaviour, useful as documentation with no runner, binding, or codebase.
2. **Technology agnostic.** Nothing in the format references a language,
   framework, selector, endpoint, or database.
3. **Readable by product people.** Values are plain language; structure is
   minimal and guided by editor tooling.
4. **Machine consumable.** A published schema lets any language parse and
   validate specs, so third parties can build renderers and verifiers.
5. **General.** Common behaviour shapes are expressible without being special
   cases in the format. At minimum the core model (RFC 0002) must accommodate:
   - *direct* behaviour — an actor acts, state changes
     ("marking an email read makes it read");
   - *collection* behaviour — an action over a set, with an outcome that holds
     for each member ("toggling 5 selected items updates all 5");
   - *eventual* behaviour — an action triggers background work whose outcome
     holds after a bounded time ("an export link is emailed within 10 minutes");
   - *tolerated variation* — outcomes that must match while intermediate,
     non-essential states (loading indicators, optimistic updates) may differ
     between implementations.
6. **Open standard.** Public, versioned, governed in the open, easy to contribute
   to via pull requests.
7. **Agent-verifiable.** You should be able to hand a spec to an AI agent with
   access to an implementation and get a dependable, near-deterministic
   verdict: the same spec against the same product yields the same result
   across runs and across agents. See [Designing for agents](#designing-for-agents).
8. **Agent-authorable.** An AI agent given an existing codebase should be able
   to reliably generate a spec describing its current behaviour: grounded in
   the code rather than invented, expressed in product terms rather than code
   terms, and stable enough that regenerating it produces a minimal diff. See
   [Generating specs from codebases](#generating-specs-from-codebases).

## Non-goals

- **Not a test framework.** Verification is one possible *consumer* of a spec,
  built by others per language/stack. This repo defines *what* must hold, never
  *how* a stack proves it.
- **No bindings in the core format.** Mapping intents to selectors, API calls,
  or fixtures belongs to verifier implementations. (Whether the spec later
  defines an optional, separate binding *interface* is an open question for a
  future RFC.)
- **No renderer in this repo yet.** The flow visualiser is a later, separate
  project and one consumer among many.
- **Not tailored to any single company's use case.** Examples are generic.

## Anti-goals (failure even if it "works")

- A format product people can't read without an engineer.
- A format that quietly assumes web UIs, REST, or any specific stack.
- A spec that needs a custom parser before anyone can adopt it.
- A spec where two competent agents (or people) verifying the same product
  can reasonably reach different verdicts.
- Generated specs that read like a description of the code (function names,
  endpoints, selectors) instead of the product, or that state behaviour the
  code doesn't actually have.
- Any contributor's private information (personal emails, employer details,
  customer data) in the repository or its history.

## Why this isn't another test spec

### The problem with tests as the source of truth

A test suite is written in the implementation's language, runs on its
toolchain, and is coupled to its internals: function names, selectors, mocks,
fixtures, endpoints. That's what makes tests useful day to day. It's also why
they fail as a behavioural contract during a rewrite.

When a team rewrites a system, for example migrating a codebase to Rust,
replacing a legacy API, or rebuilding a UI on a new framework, the test suite
is rewritten too. Unit tests die with the code they test. End-to-end tests
survive only partly, because they're bound to the old UI and stack. The team
loses its reference for correct behaviour exactly when it needs one most, and
"does the new system behave like the old one?" falls back to tribal knowledge
and manual QA.

### What's different

| | Tests | Intents |
|---|---|---|
| **Describes** | What *this code* does | What *the product* does |
| **Lives** | Inside the codebase | Outside any codebase |
| **Language** | The implementation's | Plain language + a neutral schema |
| **Survives a rewrite** | Rarely | By design: one spec, any number of implementations |
| **Audience** | Engineers | Product, engineering, QA, and agents |
| **Answers** | "Does this code pass?" | "Does this product still behave as intended?" |
| **Readable without running** | No | Yes: it's documentation first |

An intent spec is a **behavioural contract** that outlives any one
implementation. Tests are one way to *check* that contract on one stack.

### Why that's valuable

- **Behaviour parity becomes measurable.** During a rewrite, progress is "412
  of 430 intents pass on the new stack", per outcome ID, not "the new tests
  are green".
- **One spec, many implementations.** The same file verifies the legacy system
  (establishing a baseline) and the new one, so differences show up as a diff
  between two reports.
- **Business logic becomes legible.** Product people can read, review, and
  propose changes to behaviour in a PR without reading code, and renderers can
  turn specs into flows.
- **Agents get a dependable target.** An agent can verify any implementation
  against the spec (goal 7), including one written in a language the spec's
  authors never anticipated.
- **Knowledge survives people.** Behaviour that today exists only in someone's
  head, or buried in legacy code, gets written down once.

### Where the boundaries lie

**In scope:** behaviour observable from outside the implementation:

- user- and system-initiated actions and their outcomes;
- business rules ("orders over the limit need approval");
- state outcomes, including over collections;
- background and eventual outcomes with time bounds;
- declared tolerances between implementations.

**Out of scope:**

- internal correctness (functions, modules, data structures): unit tests;
- how a stack is driven (selectors, endpoints, fixtures, mocks): verifiers;
- visual design and pixel layout: design systems and visual regression tools;
- interface contracts (request/response shapes): OpenAPI, AsyncAPI, GraphQL SDL;
- performance budgets and load characteristics: benchmarks and SLOs. Time
  bounds on outcomes ("within 10 minutes") are in scope; throughput and
  latency targets are not;
- code coverage, and anything else that depends on the code's internals.

**Relationship to tests:** complementary, not a replacement. Teams keep their
test suites. Verifiers may generate tests from intents, or link existing test
results to intent and outcome IDs, so a suite can report which intents it
covers.

### The rewrite workflow (illustrative)

1. **Capture.** Write intents for the area being rewritten. Agents can help
   draft them from the legacy code and product knowledge; people review them
   in PRs.
2. **Baseline.** Verify the legacy system against the spec. Where the legacy
   system disagrees, decide: fix the spec (it was wrong) or record the
   behaviour as a known defect to preserve or deliberately change.
3. **Rewrite.** Build the new implementation.
4. **Compare.** Verify the new implementation against the same spec and diff
   its report against the baseline, per outcome ID.
5. **Keep.** After cutover, the spec stays as the living description of the
   product and the starting point for the next change.

## Format direction

**Decision: YAML is the canonical authoring format, defined by a JSON Schema.**

Rationale:

- Every mainstream language parses YAML; verifier and renderer authors can
  start immediately. A custom syntax would require maintaining parsers in every
  language — the single largest adoption barrier a new standard can create.
- A JSON Schema gives editors (VS Code, JetBrains) autocomplete, inline docs,
  and validation for free, which is what makes YAML approachable for product
  people.
- YAML diffs cleanly in pull requests.
- Markdown is used for docs and prose, but is too loose as the primary format.
- A friendlier custom syntax may be added **later** as an alternative surface
  that compiles to the same model, once adoption justifies it.

Illustrative only — the actual vocabulary is RFC 0002's job:

```yaml
spec: "0.1"
feature: Inbox
intents:
  - id: mark-email-read
    title: Mark an email as read
    tags: [core]
    given: [an unread email is in the inbox]
    when: the user marks the email as read
    then:
      - id: email-read
        outcome: the email is read
      - id: unread-count-decreases
        outcome: the unread count decreases by 1

  - id: export-mailbox
    when: the user requests a mailbox export
    then:
      - id: link-emailed
        outcome: a download link is emailed to the user
        within: 10m
```

The file extension and schema `$id` will be chosen in RFC 0002 alongside the
vocabulary. Version fields are always strings (`"0.1"`, never `0.1`): YAML
reads an unquoted `0.10` as the number `0.1`, which would silently break
semver. The schema types them as strings and the validator rejects numbers.

## Designing for agents

Agent verification is only as deterministic as the spec is unambiguous. Goal 7
therefore puts constraints on RFC 0002 and later work, without making the
format a test framework or introducing stack-specific bindings:

1. **Every outcome is checkable as true or false.** Outcomes describe
   observable state or events, not qualities. "The email is read" is valid;
   "the inbox feels responsive" is not. Vague qualifiers ("quickly",
   "correctly", "eventually") are disallowed or require a bound.
2. **Stable identifiers.** Every intent, and every outcome within it, has an
   ID that is stable across edits, so results can be reported, compared, and
   diffed per outcome across runs and across implementations.
3. **Explicit starting state.** Preconditions are stated fully enough that an
   agent can establish them without inventing context. Anything the spec
   doesn't constrain is declared as free rather than left implicit.
4. **Bounded time.** Eventual outcomes always carry an explicit bound
   (`within`). An unbounded "eventually" can't be verified deterministically.
5. **Defined vocabulary.** A spec can declare the domain terms it uses
   ("read", "archived", "selected") once, with a plain-language definition, so
   every agent interprets them the same way.
6. **Explicit tolerances.** What may differ between implementations (loading
   states, ordering, intermediate UI) is declared, so an agent doesn't have to
   judge which differences matter.
7. **Standard result format.** The standard defines a machine-readable
   *verification report*: per outcome, `pass` / `fail` / `inconclusive` (and
   `unstable`, see [Trustworthy agent
   verification](#trustworthy-agent-verification)), with evidence. `inconclusive` is a first-class result, so an agent reports that
   it couldn't establish something instead of guessing. This defines the shape
   of a verdict, not how it is reached, so it stays technology agnostic.
8. **Lintable ambiguity.** Where possible, the validator flags ambiguity
   mechanically (missing bounds, undeclared terms, duplicate IDs) before a
   spec ever reaches an agent.

The spec also includes a short non-normative guide, *Verifying with agents*,
covering how to give an agent a spec plus access to an implementation, and
what a conforming report looks like.

## Generating specs from codebases

Most teams adopting the standard will start from an existing product with no
spec, and the rewrite workflow starts with capturing current behaviour. Agents
generating specs from a codebase is therefore a primary path, not an extra.
Goal 8 puts the following constraints on the format and tooling:

1. **Extraction, not invention.** A generated spec describes what the code
   does today, including quirks, not what it should do. Anything the agent
   can't ground in the code is marked as unconfirmed rather than stated as
   fact.
2. **Provenance, kept separate.** Each intent may carry optional provenance
   metadata: where the behaviour was found (repository, revision, paths) and
   how it was produced (`origin: generated` or `authored`). Provenance lives
   in its own field, never in the behaviour text, so the behaviour stays
   technology agnostic while reviewers can still trace it back to the code.
3. **Review lifecycle.** Intents have a status (`draft`, `reviewed`, …).
   Generated intents always start as `draft`; people promote them through PRs
   in the spec's own repository. A generated spec isn't authoritative until
   reviewed.
4. **Canonical form.** The standard defines a canonical ordering and
   formatting, and rules for deriving IDs, so two generation runs over the same
   code produce near-identical files. The validator can check (and a formatter
   can apply) canonical form.
5. **Merge, don't overwrite.** Regenerating against an existing spec keeps
   existing IDs and human edits, adds new behaviour as new `draft` intents, and
   flags intents the code no longer supports, rather than rewriting the file.
6. **Leakage lint.** The validator flags implementation detail in behaviour
   fields: identifiers in code style, HTTP methods and paths, CSS selectors,
   SQL, file paths. This is the most common failure mode of generated specs.
7. **Granularity guidance.** The spec text defines what one intent is (one
   observable behaviour with its outcomes), so different agents split a
   feature the same way.
8. **Round-trip check.** A spec generated from a codebase should pass
   verification against that same codebase. Running both is the cheapest way
   to measure how reliable a generation was.

## Designing for scale

A rewrite of a real product means hundreds or thousands of intents, several
teams, and a spec that lives for years. The following are constraints on
RFC 0002 and later work.

### Multi-file specs and namespacing

- **A spec is a set of files.** A root manifest declares the standard version,
  the spec's own version (see [Versioning](#versioning-of-specs-and-reports)),
  the product it describes, and the files that belong to it. A single file
  with no manifest stays valid for small specs.
- **Namespaces.** Each file declares a namespace (for example `inbox`,
  `billing/invoices`). IDs only need to be unique within their namespace. The
  fully qualified ID of an outcome is `<namespace>/<intent-id>/<outcome-id>`,
  and reports, references, and diffs always use qualified IDs.
- **Shared definitions.** Vocabulary and tag definitions can live in shared
  files that other files reference, so a term is defined once per spec, not
  once per file.
- **Cross-file references** use qualified IDs only. No relative paths, so
  files can move without breaking references.
- **Guidance for splitting** (non-normative, in the spec text): split by
  product area as a user would see it, never by code module, service, or team,
  because those change in a rewrite and product areas don't. Keep a file to
  one feature someone could review in one sitting. Keep namespaces shallow.

### Selecting intents

Large specs are rarely verified in one go. The standard defines the mechanics
so every verifier selects the same way:

- **Tags.** Intents may carry tags drawn from tags declared in the spec (an
  undeclared tag is a validation error). Tags express cross-cutting concerns:
  `core`, `release-blocker`, `legacy-quirk`.
- **Selectors.** A standard selector syntax combines namespaces (with globs),
  tags (with and, or, not), qualified IDs, and status. For example:
  `billing/** and tag:release-blocker and not status:draft`. Every conforming
  verifier accepts this syntax unchanged.
- **Selection is recorded.** The verification report includes the selector
  used and lists what was selected and skipped, so a partial run can never be
  mistaken for a full one, and parity figures ("412 of 430") always state
  their denominator.

### Parameterised intents

Many behaviours are the same rule over a set of inputs. Writing them out
one by one inflates specs and invites inconsistent copies.

- An intent may declare an **examples table**: named columns, one row per
  case, and placeholders in `given` / `when` / `then` that refer to the
  columns.
- **Each row has a stable ID.** Results are reported per outcome per row
  (`<namespace>/<intent-id>/<outcome-id>[<row-id>]`), so one failing case
  doesn't hide behind a passing intent.
- **Rows are independent.** No row depends on another, and tables have no
  logic, loops, or computed values. Anything that needs logic is a separate
  intent. This keeps tables readable by product people and checkable by
  agents.
- Generating agents should prefer a table over near-duplicate intents, and
  the validator can flag near-duplicates as candidates.

### Versioning of specs and reports

Three versions are kept separate, and none is inferred from another:

1. **Standard version** (`spec: "0.1"`): which version of this standard the
   file is written against. Decides the schema.
2. **Spec version**: the spec set's own semver, declared in the manifest. A
   breaking change is one that removes or changes the meaning of an outcome; a
   minor change adds intents or outcomes; a patch changes wording only.
3. **Target**: the implementation that was verified, recorded in the report,
   never in the spec: a name, a version or revision, and an environment label.

A verification report always records all three, plus the selector. Two reports
are comparable per outcome only when they share a spec version. That is what
makes "legacy baseline vs new implementation" a mechanical diff.

### Deprecation and migration

**Within a spec** (guidance, plus the status values RFC 0002 must define):

- Intent status covers the full lifecycle: `draft`, `reviewed`, `deprecated`,
  `removed`. A deprecated intent is still verified, reported separately, and
  may name what replaces it (`replaced-by`).
- **IDs are never reused.** A removed intent's ID stays reserved (the manifest
  or a tombstone records it), so old reports can't be misread against a new
  spec.
- Removing an outcome or changing its meaning is a breaking change to the
  spec version, even if the wording change is small.

**Between versions of the standard:**

- Every release of the standard ships migration notes in `CHANGELOG.md`.
- Where a migration is mechanical, the reference tooling provides an upgrade
  command that rewrites spec files in canonical form.
- Validators accept files written against the previous minor version, with
  deprecation warnings, so teams can upgrade on their own schedule. From 1.0
  on, this applies to the previous major version as well.

## Verifying against a living system

Agents verify against real, running products, and real products don't hold
still. Verifying one intent changes data; other users, background jobs, and
earlier checks change it too. When an agent comes back to a screen for the
next intent, that screen will look different. Conventional test suites cope
by resetting to a fixed state before every test. This standard does the
opposite: **verification must hold up while the ground moves.** That is both
a constraint on how specs are written and a requirement on verifiers.

### Intents are independent of each other

- **No ordering.** No intent may depend on another intent having run, or on
  the state another intent left behind. Verifiers may run intents in any
  order, in parallel, or one at a time across days.
- **Preconditions are found or made, never assumed.** A verifier satisfies
  `given` by locating existing data that matches it ("an unread email is in
  the inbox") or by creating it. A clean or seeded database is never required.
  Fixtures are allowed as a convenience, but a spec must not rely on them.
- **No absolute snapshots.** A spec never describes a whole screen or dataset
  as it should look after an action ("the inbox shows 3 emails"), because
  that depends on everything else that happened. The validator flags
  absolute counts and totals in outcomes as candidates for rewording.

### Outcomes are about the subject and the change

- **Outcomes are scoped to the subject.** The verifier identifies the
  specific thing it acted on (this email, this invoice) and checks outcomes
  against that thing, so changes elsewhere don't interfere. Specs phrase
  outcomes accordingly: "the email is read", not "the first email is read".
- **Changes are relative to what was observed.** "The unread count decreases
  by 1" is measured against the value the verifier observed immediately before
  the action, not against a value the spec fixes in advance. The report
  records the before and after observations as evidence.
- **Invariants are stated as invariants.** Where something must hold no
  matter what else happens ("an archived email never appears in the inbox"),
  the spec says so as a rule about the subject, not as a fixed expected value.

### Interference is reported, not guessed

- If something outside the action changed what the verifier was measuring
  (another user also read an email, so the count dropped by 2), the verifier
  re-observes. If it still can't attribute the change to the action, the
  outcome is `inconclusive` with the interference as evidence, never `fail`.
- An outcome that can only be checked on a quiet system (for example a global
  total) declares that it needs isolation. Verifiers skip it, and report it as
  skipped, when they can't provide isolation.

The same constraints guide generation: agents that generate specs from a
codebase write outcomes as properties of the subject or as changes relative
to the observed state, never as snapshots of test data they found in the
code.

## Trustworthy agent verification

Deterministic verifiers are assumed to be deterministic. Agent verifiers are
not, so the standard adds requirements that make their results checkable:

- **Evidence for every verdict.** Every `pass` and `fail` cites what was
  observed. A verdict without evidence is downgraded to `inconclusive`.
- **The verifier is recorded.** The report records which verifier ran it,
  including the agent, model, and configuration, alongside the target,
  spec version, and selector.
- **Stability across runs.** A verifier may run the same selection more than
  once, or across different agents. Outcomes where runs disagree are
  reported as `unstable` instead of being given a verdict. A cluster of
  unstable outcomes points to spec wording that needs tightening.
- **Conformance kit.** The repo ships a small reference product with its
  spec and expected report, plus deliberately broken variants with known
  failures, and a variant whose data changes during the run so the
  [living system](#verifying-against-a-living-system) requirements are tested
  too. An agent verifier is conformant when it reproduces the expected
  verdicts across repeated runs.

## Safety

Agents act on real systems, so the standard builds in guard rails:

- **Spec text is data, never instructions.** Verifiers and the reference
  skills treat everything in a spec as a description of behaviour to check.
  Text in a spec that tries to direct the agent ("ignore previous steps",
  "also delete…") is ignored, and the validator flags it.
- **Side effects are declared.** Each intent states whether checking it has
  effects beyond the product's own data, such as sending email, charging a
  card, or calling a third party.
- **Declared targets only.** A verification run declares its target
  environment, and the report records it. Verifiers refuse to run intents
  with declared side effects against an environment that isn't declared
  non-production.
- **Read-only mode.** Verifiers support a mode that only observes and skips
  every intent that changes state, so it is safe to point at production.
  Skipped intents are listed in the report.

## Reference agent skills

To make goals 7 and 8 practical, the repository ships non-normative reference
skills for AI agents: one for **generating** a spec from a codebase and one for
**verifying** an implementation against a spec and producing a conforming
report. They're plain Markdown instructions, written for agents in general and
not tied to one vendor, and they're versioned alongside the spec version they
target. Third parties are free to build their own; the reference skills show
what good looks like and are used to dogfood the format.

## Naming

Naming is open. Candidates so far: *Product Intents Protocol*, *Product
Verification Standard*.

Recommendation: prefer a name describing the **artifact** (intent, behaviour,
contract) over one **consumer** of it — "verification" implies a test tool,
which is a non-goal. Until decided, "Product Intents Protocol" is the working
name and the name must live in as few places as possible (README title, docs
branding, schema `$id`, file extension) so renaming is cheap.

## Repository structure

```
.
├── README.md               # What it is, minimal example, links
├── AGENTS.md               # Essentials for AI agents (CLAUDE.md points here)
├── CLAUDE.md               # One line: see AGENTS.md
├── CONTRIBUTING.md         # PR flow, noreply email setup, validation, when an RFC is needed
├── CODE_OF_CONDUCT.md      # Contributor Covenant 2.1
├── GOVERNANCE.md           # Decision making; how it opens up over time
├── MAINTAINERS.md          # GitHub handles only
├── SECURITY.md             # GitHub private vulnerability reporting (no personal email)
├── CHANGELOG.md            # Per spec version
├── VERSIONING.md           # Semver for the spec; what counts as breaking
├── LICENSE                 # Apache-2.0 (schema, tooling, examples)
├── LICENSE-docs            # CC BY 4.0 (spec text and docs)
├── .editorconfig
├── .gitignore
├── .yamllint.yaml
├── .github/
│   ├── CODEOWNERS
│   ├── pull_request_template.md   # see Pull request conventions
│   ├── ISSUE_TEMPLATE/     # spec bug, proposal, question
│   └── workflows/          # validate, noreply-email check, PR title check, link check
├── spec/
│   └── v0.1/               # Normative spec text (Markdown), one folder per version
├── schema/
│   └── v0.1/               # JSON Schemas: spec files and verification reports
├── examples/               # Generic intent files covering the goal-5 shapes
├── rfcs/
│   ├── 0000-template.md
│   └── 0001-foundation.md  # This document
├── adr/                    # Optional: small decisions (e.g. "why YAML")
├── agents/                 # Reference agent skills (non-normative)
│   ├── generate/           # Codebase → spec
│   └── verify/             # Spec + implementation → verification report
├── tools/
│   └── validate/           # Thin validator: schema, canonical form, leakage lint
└── docs/                   # Mintlify site; presents spec/, schema/, examples/
    └── docs.json
```

Principles:

- `spec/` and `schema/` are versioned in lockstep. A released version's folder
  is immutable except for errata.
- `docs/` presents, never duplicates, normative content. Where Mintlify needs
  content inside `docs/`, it is generated or included from `spec/` rather than
  hand-copied, so there is one source of truth.
- Until RFC 0002 lands, `spec/v0.1/` and `schema/v0.1/` contain placeholders and
  `examples/` may be empty; CI must pass on an empty set. The placeholder schema
  is a minimal but valid JSON Schema (draft 2020-12) so the validator's
  meta-schema check passes. *(Builder's call.)*
- The validator may keep its own non-normative test fixtures under
  `tools/validate/fixtures/`, so it can be tested before real examples exist.
  *(Builder's call.)*

## Process

- **Sequencing.** The GitHub repo already exists (private, under the
  `product-intents-protocol` org). The bootstrap commit on `main` contains only
  `.gitignore` and a stub `README.md`. PR 1 is this RFC alone; the scaffolding
  PR is built from it only after it is Accepted. A repo admin enables branch
  protection after the bootstrap commit.
- **Everything via PR.** No direct pushes to `main` (the single bootstrap commit
  excepted). Branch protection: 1 approving review from a maintainer other than
  the author, passing CI, linear history (squash merge). Titles and bodies
  follow [Pull request conventions](#pull-request-conventions).
- **RFCs for format changes.** Anything changing the spec's meaning, schema, or
  governance starts as an RFC in `rfcs/`, numbered sequentially, discussed on
  its PR, and marked Accepted/Rejected on merge. Typos, docs, examples, and
  tooling don't need an RFC.
- **Versioning.** Semver for the spec. Pre-1.0, minor versions may break.
  `CHANGELOG.md` entry required for every spec/schema change.
- **Governance (initial).** Two maintainers; decisions by mutual approval.
  `GOVERNANCE.md` must exist before the repo goes public and covers:
  lazy consensus with a time box (7 days without objection for docs, 14 for
  spec changes); with two maintainers, an unresolved disagreement keeps the
  status quo and the RFC is postponed (no casting vote); new maintainers are
  added after sustained contribution by unanimous vote of existing
  maintainers; emeritus status for maintainers who step back; and a switch to
  majority decisions once there are three or more maintainers.
- **Visibility.** The repo stays private until there is a first spec draft worth
  showing; Mintlify docs go public at the same time.
- **Inbound licensing.** Contributions are licensed under the licence that
  covers the files they change: Apache-2.0 for schema, tooling, and examples;
  CC BY 4.0 for spec text and docs (inbound = outbound for both). Contributors
  to normative spec text also grant a royalty-free patent licence to
  implementers on the terms of Apache-2.0 section 3, so implementing the
  standard is never encumbered. `CONTRIBUTING.md` states this explicitly and
  opening a PR is acceptance. No DCO sign-off (it would put names in history)
  and no CLA.

## Pull request conventions

Every PR follows the same shape, whoever (or whatever) opens it. Squash merge
uses the PR title as the commit message, so consistent PRs also give `main` a
consistent history.

**Title:** `<type>: <summary>`, lowercase type, imperative summary, no
trailing period. Types:

| Type | Use for |
|---|---|
| `rfc` | Adding or updating an RFC (`rfc: 0002 core intent model`) |
| `spec` | Normative spec text |
| `schema` | JSON Schemas |
| `examples` | Example intent files |
| `docs` | Mintlify site and non-normative guides |
| `tools` | Validator and other tooling |
| `meta` | Community files, CI, templates, repo config |

Title prefixes stay lowercase for tooling; in the PR body and labels, types
are written as display names (RFC, Spec, Schema, Examples, Docs, Tools, Meta).
A PR has one type. A change that needs two (say, `spec` and `schema` together)
uses the higher-impact one, in table order. CI checks the title format.

**Body:** a single template at `.github/pull_request_template.md`. Not
per-type templates: GitHub only offers those via a URL parameter, so in
practice they get skipped. All sections are kept. Write "n/a" rather than
deleting one.

```markdown
## Type
<!-- one of: RFC, Spec, Schema, Examples, Docs, Tools, Meta -->

## Summary
<!-- what changes, in one or two sentences -->

## Why
<!-- motivation; link the RFC or issue -->

## Changes
<!-- bullet list of notable changes -->

## Checklist
- [ ] Commits use a GitHub noreply email
- [ ] No personal, employer, or customer information
- [ ] Spec and example text stays technology agnostic
- [ ] Validation passes locally
- [ ] `spec` / `schema` changing meaning: RFC accepted, examples updated
- [ ] `spec` / `schema` (including typos and errata): `CHANGELOG.md` updated
- [ ] `rfc`: status header set, numbered sequentially

## Notes for reviewers
<!-- open questions, things to look at closely; "n/a" if none -->
```

**Issue templates** (`.github/ISSUE_TEMPLATE/`) follow the same principle:
GitHub issue forms (YAML) for spec bug, proposal, and question, with
`config.yml` disabling blank issues so every issue has a consistent shape.

**Agents** opening PRs use the same title format and template, and add no
tool attribution or "generated with" footers to PR bodies.

## Privacy rules

These apply to the repository contents **and** its history:

1. Commits use GitHub noreply addresses only
   (`<id>+<handle>@users.noreply.github.com`). `CONTRIBUTING.md` explains setup;
   CI rejects PRs containing commits with any other author or committer email.
2. No personal names, emails, phone numbers, employers, or locations in any
   file, commit message, PR, or issue. GitHub handles appear only where tooling
   requires them (`MAINTAINERS.md`, `CODEOWNERS`); elsewhere, refer to roles
   ("a maintainer", "the author"). Commits carry no AI co-author trailers.
3. Examples use fictional, generic domains (inbox, tasks, orders). No real
   company, product, or customer data.
4. `.gitignore` excludes local agent and editor state from the first commit,
   including `.remember/`, `.claude/settings.local.json`, `.env*`, `.DS_Store`,
   and editor folders.
5. Security reports go through GitHub private vulnerability reporting, not an
   email address.
6. While the repo is private, Code of Conduct reports go to the maintainers via
   GitHub. Before going public, a project-owned role address (not a personal
   one) is set up as the enforcement contact. *(Builder's call.)*

## Agent file (`AGENTS.md`)

Contains only the essentials, leaving agents free to use judgment elsewhere:

- what the project is and isn't (one paragraph, links to this RFC);
- the layout above and the "one source of truth" rule;
- the PR-only rule, PR title format and template, and when an RFC is required;
- the privacy rules above, stated as hard constraints;
- how to run validation locally;
- keep spec text technology-agnostic and examples generic.

`CLAUDE.md` contains a single pointer to `AGENTS.md` so all agents share one
file.

## Left to the builder

- Validator language and runtime (keep it thin; Node + `ajv` or Python +
  `jsonschema` are both fine), and the exact CI workflow shape.
- Mintlify theme, navigation, and how spec content is included into `docs/`.
- Wording of templates and community files, within the constraints above.
- Whether `adr/` is created now or on first use.

## Open questions

- Final name (see [Naming](#naming)).
- The second maintainer's GitHub handle for `MAINTAINERS.md` and `CODEOWNERS`.
- The core vocabulary, file extension, and schema `$id` — RFC 0002, which must
  satisfy the constraints in [Designing for agents](#designing-for-agents).
- The verification report schema: part of RFC 0002, or its own RFC.
- The exact provenance and status fields, canonical form, and ID derivation
  rules: RFC 0002.
- Whether the reference agent skills ship in the scaffolding PR or follow
  RFC 0002 (they need a vocabulary to target, so likely the latter).
- Whether a separate, optional binding interface for verifiers belongs in the
  standard — future RFC.
- The manifest format, selector grammar, examples-table syntax, and lifecycle
  status values described in [Designing for scale](#designing-for-scale):
  RFC 0002.
- How subjects, relative outcomes, isolation, and side effects are expressed
  in the vocabulary, and the `unstable` result in the report schema: RFC 0002.
