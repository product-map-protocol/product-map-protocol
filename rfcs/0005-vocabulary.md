# RFC 0005: Vocabulary — terms, field names, file extensions and schema IDs

- **Status:** Accepted
- **Authors:** Project maintainers
- **Created:** 2026-11-11
- **Requires:** [RFC 0001](0001-foundation.md), [RFC 0002](0002-spec-and-claims-format.md), [RFC 0003](0003-observations-and-verification.md)

## Summary

RFC 0001 fixed the model. RFC 0002 says what the spec and claims set must be
able to express, and RFC 0003 says the same for observation reports. Neither
names anything. This RFC does: the standard's own terms, the field names in
all three files, how values are written, file extensions, and schema `$id`s.
It also answers how a claim says "same as intent".

It answers the first two open questions in RFC 0002. Rules and meaning stay in
0001–0003. This RFC only decides what things are called and how they are
written.

## Terms

The standard's own words. Each is used in exactly this sense in the spec text,
the schemas and the docs.

| Term | Meaning |
|---|---|
| **Product** | The thing being described. One spec describes one product. |
| **Spec** | The product's tree, intents, invariants, terms and tags. One or more spec files. |
| **Subject** | A stable place in the tree that statements are about. Has an ID, no text of its own. |
| **Statement** | A checkable sentence about a subject, with its preconditions, time bound and examples. |
| **Intent** | A statement of how the product should behave. Confirmed by a human. |
| **Claim** | A statement of how one build is believed to behave. |
| **Invariant** | A statement about every case, applied to one or more subtrees. Can be an intent or a claim. |
| **Build** | One implementation of the product: a codebase, branch, deployment or rewrite. |
| **Claims set** | All the claims for one build, made against one spec version. |
| **Observation** | One check of one statement against one build at one time, with a result and evidence. |
| **Report** | The observations from one verification run, with the selection it covered. |
| **Verifier** | Whatever produces observations: an agent, a test runner, a person. |
| **Term** | A domain word declared in the spec with a plain-language definition. |
| **Candidate intent** | A proposed intent with a source, kept outside the spec until confirmed (RFC 0004). |
| **Link** | A typed connection from one subject to another, across the tree (RFC 0006). |
| **Effect** | A link whose kind marks it as something the product does or changes as a consequence. |
| **Downstream** | Everything reachable from a subject by following its links. |
| **Flag** | A finding a person should look at, with a code and a level (RFC 0006). |

Words to avoid in spec text and docs, because they blur the records apart:
*requirement*, *expectation* and *acceptance criterion* (say intent);
*test* and *scenario* (say statement or observation); *pass* and *fail*
(say `matches` and `does-not-match`).

## Conventions

- **Keys are kebab-case** (`applies-to`, `same-as-intent`). No camelCase or
  snake_case anywhere.
- **IDs are lowercase kebab-case segments.** A segment matches
  `[a-z0-9]+(-[a-z0-9]+)*`. Subject IDs join segments with `/`.
- **Versions are strings.** `"0.1"`, never `0.1` (RFC 0001).
- **Durations are plain words**: a whole number and a unit, from `seconds`,
  `minutes`, `hours` and `days` (`5 minutes`, `14 days`; `1 minute` is also
  accepted). ISO 8601 durations (`PT5M`) are rejected, because product people
  can't read them.
- **Timestamps are RFC 3339 in UTC** (`2026-11-11T09:20:45Z`). They appear
  only in reports, which machines write.
- **A short form and a long form.** Wherever a statement is expected, a plain
  string is the short form. The long form is a map with `text` and the
  optional fields below. Tooling writes the short form whenever the long form
  isn't needed.
- **Unknown keys are errors**, except keys starting with `x-`, which are
  reserved for tools and ignored by the standard.

## File kinds and extensions

| File | Extension | First key |
|---|---|---|
| Spec file | `.spec.yaml` | `spec: "0.1"` |
| Claims set | `.claims.yaml` | `claims: "0.1"` |
| Report | `.observations.yaml` | `observations: "0.1"` |

- **The first key names the file kind and the standard version** in one line,
  as `openapi: "3.1.0"` does. Tools detect a file by this key, not by its
  name. The extension is for people and editors.
- **No project name in extensions or keys.** The name is still open
  (RFC 0001), and renaming the standard must not rename every file that uses
  it.
- **The root spec file is `product.spec.yaml`.** It is the only file with a
  `product` key. A small product can keep everything in it.
- `.yml` is accepted when reading. Tools write `.yaml`.

## The spec

### Root file

```yaml
spec: "0.1"
product:
  id: timed-tickets
  name: Timed Tickets
version: "1.4.0"                # the spec's own semver (RFC 0002)
settled-within: 14 days         # how recent a matches must be to settle a subject
files:
  - checkout.spec.yaml
  - shared/terms.spec.yaml
```

| Key | Required | Value |
|---|---|---|
| `spec` | yes | Standard version |
| `product` | yes | `id` (an ID segment) and `name` (display text) |
| `version` | yes | The spec's semver, as a string |
| `settled-within` | yes | Duration. The "recent" window from RFC 0001. No default: every spec states it |
| `files` | no | Other spec files, as paths relative to the root file |
| `terms`, `tags`, `link-kinds`, `subjects`, `invariants` | no | As in any spec file, below |

`files` is the only place in the standard that uses a file path.
Cross-references always use IDs (RFC 0002).

### Any spec file

```yaml
spec: "0.1"
terms:
  slot: A fixed entry time with a capacity.
  sold out: A slot with no tickets left to buy.
tags:
  release-blocker: Must be settled before a release ships.
subjects:
  - id: checkout
    intent: A visitor can buy tickets for a chosen slot.
  - id: checkout/full-slot
    intent: You can't buy a ticket for a full slot.
    tags: [release-blocker]
  - id: checkout/full-slot/feedback
    intent: When a slot is full, 'Buy' is disabled and 'Sold out' is shown.
invariants:
  - id: never-oversell
    applies-to: [checkout/**]
    intent: Tickets sold for a slot never exceed its capacity.
```

- `terms` maps a term to its definition. Terms may contain spaces. A term is
  declared once across all spec files.
- `tags` maps a tag ID to what it means. Only declared tags may be used.
- `link-kinds` maps a link kind ID to its meaning, or to a map with
  `meaning` and `effect` (RFC 0006). Core kinds aren't declared.
- Keys from different files are merged. A duplicate ID, term, tag or link
  kind is an
  error.

### Subjects

| Key | Value |
|---|---|
| `id` | The subject's path (RFC 0002) |
| `intent` | A statement |
| `tags` | List of declared tag IDs |
| `tolerances` | List of plain-language things that may differ between builds |
| `side-effects` | List of plain-language effects outside the product: "sends an email", "charges a card" |
| `needs-isolation` | `true` if the subject can only be checked on a quiet system (RFC 0003) |
| `retired` | See [Retiring](#retiring) |
| `links` | List of links leaving this subject: one kind key whose value is the target ID, and an optional `within` (RFC 0006) |

**There is no `parent` key.** The parent is the ID with its last segment
removed, so a `parent` key could only repeat the ID or contradict it. Every
prefix of a subject ID must itself be a subject in the spec or in a claims set
(RFC 0001, rule 4: no empty nodes). The illustrative example in RFC 0002 used
`parent`; this RFC drops it.

`side-effects` is free text because the list of possible effects is open.
What matters to a verifier is whether the list is empty (RFC 0003, Safety).

### Statements

The long form of a statement:

```yaml
intent:
  text: A refund for an order paid by {method} reaches the payer as {method}.
  given:
    - The order was paid in full by {method}.
    - The visitor has asked for a refund.
  within: 3 days
  examples:
    - id: card
      method: card
    - id: voucher
      method: voucher
```

| Key | Value |
|---|---|
| `text` | The sentence. Required |
| `given` | List of preconditions, each found or made by the verifier (RFC 0003) |
| `within` | Duration. Required for eventual outcomes (RFC 0002, Bounded time) |
| `examples` | An examples table: a list of rows |

- **An examples table is a list of rows.** Each row has an `id` (an ID
  segment) and one value per placeholder. The columns are the placeholder
  names in `text` and `given`.
- **Placeholders are `{name}`**, where `name` is an ID segment. A row must
  give every placeholder, and nothing else besides `id`.
- **A row is addressed as `subject-id#row-id`**, for example
  `checkout/refund#card`. It gets its own observation (RFC 0002).
- An intent and a claim are the same statement when they are equal after the
  short form is expanded. Rewording makes them different statements.

### Invariants

| Key | Value |
|---|---|
| `id` | An ID segment. Invariant IDs and top-level subject IDs share one namespace |
| `applies-to` | List of subtree globs: a subject ID, optionally ending in `/**` |
| `intent` | A statement. `examples` aren't allowed on invariants |
| `tags`, `retired` | As for subjects |

The full selector syntax (RFC 0002) is wider than `applies-to` needs. An
invariant applies to subtrees, never to a state or a tag, because what it
covers must not change between runs.

### Retiring

```yaml
- id: checkout/full-slot/waitlist
  retired:
    replaced-by: waitlist/join
```

`retired: true` retires a subject with no replacement. A retired subject keeps
its `id` and may keep its `intent` for reading old observations. Retired IDs
stay reserved (RFC 0002).

## The claims set

```yaml
claims: "0.1"
build: legacy-web
spec-version: "1.4.0"
subjects:
  - id: checkout
    same-as-intent: true
  - id: checkout/full-slot
    same-as-intent: true
  - id: checkout/full-slot/feedback
    claim: When a slot is full, 'Buy' is hidden.
    source: observed on revision 4f2a91c
  - id: checkout/full-slot/waitlist
    claim: When a slot is full, a waitlist link is shown.
invariants:
  - id: never-oversell
    same-as-intent: true
```

| Key | Required | Value |
|---|---|---|
| `claims` | yes | Standard version |
| `build` | yes | The build's ID, an ID segment, unique within the product |
| `spec-version` | yes | The spec version the claims were made against |
| `subjects`, `invariants` | no | Entries with `id` and exactly one of `claim` or `same-as-intent` |

Per entry:

| Key | Value |
|---|---|
| `id` | A subject or invariant ID. May be new to the spec: that subject is unconstrained |
| `claim` | A statement |
| `same-as-intent` | `true`. The claim is the intent's statement, with nothing restated |
| `source` | Free text: where the claim came from (RFC 0001: provenance never goes in the statement) |
| `links` | The build's links from this subject. Leaving it out means not claimed yet; `[]` claims none |

### How a claim says "same as intent"

**`same-as-intent: true`, resolved against the claims set's `spec-version`.**

- It points at the intent rather than copying it, because RFC 0001 says that
  when they agree they are *the same statement*, not two similar ones. A copy
  would turn into a mismatch the first time someone fixed a typo in the
  intent.
- It resolves against the spec version the set records, not the latest. When
  an intent's meaning changes, the spec's major version changes (RFC 0002),
  and the claim keeps pointing at what was actually claimed. A tool that
  finds the set behind the spec's major version flags every `same-as-intent`
  in it for re-checking.
- `same-as-intent` on a subject with no intent, or together with `claim`, is
  an error.
- `false` is not allowed. A claim that differs is written out with `claim`.

Rejected alternatives: `claim: intent` (overloads the statement field with a
magic string that could be a real claim); `claim: { same-as: ... }` (only one
thing can be pointed at, so naming it adds nothing); leaving `claim` out to
mean "same" (it then can't be told apart from "not claimed yet").

## The report

This section names the fields RFC 0003 describes. What each must contain, and
what a verifier checks, stays in RFC 0003.

```yaml
observations: "0.1"
build: legacy-web
spec-version: "1.4.0"
verifier:
  agent: example-observer 0.3
  model: example-model-2
  configuration: read-only
selection: checkout/**
started: 2026-11-11T09:00:00Z
finished: 2026-11-11T09:04:12Z
results:
  - id: checkout/full-slot/feedback
    checked: claim
    at: 2026-11-11T09:01:30Z
    result: matches
    evidence:
      - ref: https://ci.example.test/runs/8812/screens/14
    negative-control:
      result: does-not-match
      evidence:
        - ref: https://ci.example.test/runs/8812/screens/15
  - id: checkout/refund#voucher
    checked: both
    at: 2026-11-11T09:02:05Z
    result: inconclusive
    evidence:
      - text: Another order changed the slot's capacity during the check.
skipped:
  - id: checkout/pay
    reason: Declares side effects and the target isn't declared non-production.
```

| Key | Value |
|---|---|
| `observations` | Standard version |
| `build`, `spec-version` | As in a claims set |
| `verifier` | `agent`, `model` and `configuration`, as free text (RFC 0003) |
| `selection` | The selector the run covered (RFC 0002) |
| `started`, `finished` | Timestamps |
| `results` | One entry per observation |
| `skipped` | Subjects in the selection that weren't checked, each with an `id` and a `reason` |

Per result:

| Key | Value |
|---|---|
| `id` | Subject, row (`id#row`) or invariant ID |
| `checked` | `intent`, `claim`, or `both` when they are the same statement |
| `at` | Timestamp |
| `result` | `matches`, `does-not-match`, `inconclusive` or `unstable` |
| `evidence` | List of items, each either `text` (inline) or `ref` (a URI to evidence held elsewhere) |
| `negative-control` | Required with `matches`: the inverted check's `result` and `evidence` |
| `evidence-kind` | Invariants only: `sampled`, `generated`, `proven` or `enforced` |
| `before`, `after` | Optional evidence items for state either side of the action (RFC 0003) |
| `links` | Links seen leaving the subject: each a link, plus `result`, `evidence` and, with `matches`, `negative-control` |

`ref` only names the field. What a valid reference looks like is still an open
question in RFC 0003.

## States

Tools work out a state for every subject, examples row, invariant and link
(RFC 0006) in a build, as of a moment. States are computed, never written in
a spec, claims set or report. Their names:

| State | When |
|---|---|
| `wanted-not-built` | There's an intent and no claim |
| `unconstrained` | There's a claim and no intent |
| `settled` | Intent and claim are the same statement, and it `matches` |
| `bug` | Intent and claim are the same statement, and it `does-not-match`; or they differ and both `does-not-match` |
| `unverified` | Intent and claim are the same statement, with no `matches` or `does-not-match` |
| `stale-claim` | Intent and claim differ, and the intent `matches` |
| `improvement` | Intent and claim differ, the intent `does-not-match` and the claim `matches` |
| `mismatch` | Intent and claim differ, and the results don't decide any of the above |

Each rule reads the latest recent observation of the intent, the claim, or
both (`checked: both`).

- "Recent" is the spec's `settled-within`, counted back from the moment the
  state is worked out (RFC 0001).
- For a subject with an examples table, each row has its own state, and the
  subject has none of its own.
- If the intent `matches`, the claim is stale whatever its own result: the
  build does what's wanted, so the description is what's out of date.
- **Links.** An intended link that's missing from a subject's claimed links
  is a claim that the link doesn't exist, so intent and claim differ. An
  observed `does-not-match` for it is the claim matching. An intended link on
  a subject whose links aren't claimed yet is `wanted-not-built`.

## Schemas

| Schema | Validates | `$id` path |
|---|---|---|
| Spec | `*.spec.yaml` | `/schema/v0.1/spec.schema.json` |
| Claims set | `*.claims.yaml` | `/schema/v0.1/claims.schema.json` |
| Report | `*.observations.yaml` | `/schema/v0.1/observations.schema.json` |

- Schemas are JSON Schema draft 2020-12, in `schema/v0.1/` (RFC 0001,
  Repository structure).
- **The `$id` path is fixed here; the host is not.** The host will be a
  domain the project controls, chosen along with the name. Until then the
  schemas are unpublished and editors load them by file path. No `$id` is
  published under a host the project might give up.
- The version in the path is the standard's minor version. Patch releases
  don't change `$id`s.

## Drawbacks

- `.spec.yaml` is a common suffix and may clash with other tools in the same
  repository. Detection by first key keeps that harmless for our tools, but
  editors that match schemas by filename may pick the wrong one.
- Plain-word durations are a small grammar that every implementation must
  parse, where ISO 8601 has libraries.
- No `parent` key means a subtree can't be moved under a new parent without
  changing its IDs. That is intended: RFC 0002 says moving files never changes
  IDs, and moving a subject in the tree is a real change to the product's
  design.

## Changes to other RFCs

- **0001:** add this RFC to "How the RFCs fit together".
- **0002:** the starting-point example drops `parent`; the first two open
  questions point here. This RFC also proposes that `settled-within` has no
  default, which answers half of 0002's question about the "recent" window.
  Whether a subject can override it stays open there.

## Open questions

- The host for schema `$id`s. Waits on the name (RFC 0001).
- Whether `files` may use globs (`checkout/*.spec.yaml`) or must list every
  file.
- Whether a term can have synonyms that the undeclared-term lint accepts.
- Whether `side-effects` needs a small fixed list alongside free text so tools
  can group them.
