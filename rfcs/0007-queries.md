# RFC 0007: Queries

- **Status:** Accepted
- **Authors:** Project maintainers
- **Created:** 2026-11-17
- **Requires:** [RFC 0005](0005-vocabulary.md), [RFC 0006](0006-links-and-effects.md)

## Summary

RFCs 0001–0006 define files: what a product's definition says. This RFC
defines **queries**: the questions any tool can ask of a definition, and the
exact shape of each answer. A visualiser, an agent, a CI check or an editor
that implements these queries gets the same answer from the same files.

The queries are the protocol layer of the standard. They're defined
independently of transport. This RFC also defines how they're offered over
MCP, so that agents can use them directly.

## Motivation

The reference tools needed the same seven questions answered: the command
line for CI, the MCP server for agents, and the visualiser for product
people. Each question was answered by the shared library, but nothing said
what a correct answer is. A second implementation, in another language or
inside an editor, would have to copy the library's behaviour by reading its
code.

States and flags are already defined (RFCs 0005 and 0006). What's missing is
the questions, their inputs and the shape of their answers.

## The queries

Every query reads one **product**: its spec, plus any claims sets and reports.
How a product is found is up to the implementation, whether that's a folder,
a repository or a URL.

| Query | Asks | Inputs | Answers with |
|---|---|---|---|
| `validate` | Are the files right? | product | A list of findings |
| `search` | Where does something live? | product, `query` | A list of matches |
| `describe` | What is this subject? | product, `subject`, `build`?, `as-of`? | A subject view, or not found |
| `downstream` | What does this affect? | product, `subject`, `build`? | A list of reaches |
| `states` | Where does a build stand? | product, `build`, `as-of`? | States for targets and links |
| `flags` | What needs looking at? | product, `build`, `as-of`? | A list of findings |
| `compare` | What did a change miss? | `before`, `after`, `build`? | A list of findings |

- `as-of` is an RFC 3339 timestamp. If it's left out, it's the moment of the
  query.
- `build` is a build's ID. Where it's optional and left out, only the spec's
  intended links are used.
- Every query only reads. Queries that write are an open question below.

### What each query does

- **`validate`** returns schema errors for each file, and the rules the
  schemas can't express (RFC 0005, RFC 0006, and the cross-file rules listed
  in `schema/v0.1/README.md`).
- **`search`** returns subjects for which every word of `query` appears in the
  ID, or in a statement's text, preconditions or example values, ignoring
  case. Results are ordered by `score`, then by ID. A word found in the ID
  scores 2, and a word found only in statements scores 1.
- **`describe`** returns one subject or invariant, as the subject view below.
- **`downstream`** returns everything reachable from `subject`, as defined in
  RFC 0006, nearest first.
- **`states`** returns the state of every target and link, as defined in
  RFC 0005.
- **`flags`** returns the one-snapshot flags from RFC 0006 for `build`.
- **`compare`** returns the across-a-change flags from RFC 0006, for the spec
  and, given `build`, for that build's claims set.

## Answers

Answers are JSON. Keys follow the standard's own convention: kebab-case
(RFC 0005). A link always has the same shape, in every answer:

```json
{ "from": "bookings/cancel", "kind": "changes", "to": "loyalty/points", "within": "5 minutes" }
```

`within` appears only when the link has one.

### Finding

```json
{
  "code": "link-mismatch",
  "level": "warning",
  "message": "Intended \"bookings/cancel changes loyalty/points\", but the build's claim differs.",
  "file": "builds/legacy-web.claims.yaml",
  "subject": "bookings/cancel",
  "link": { "from": "bookings/cancel", "kind": "changes", "to": "loyalty/points" }
}
```

`code` and `level` are required. `code` is a flag code from RFC 0006, a
validation code, or `schema`. `message` is for people: its wording isn't part
of the standard. `file`, `subject`, `link` and `path` appear when they apply.
`path` is the chain of links from a changed subject to the effect it flags.

### Match

```json
{ "id": "notifications/waitlist-email", "text": "A waitlist email states the slot time and when the offer expires.", "score": 4 }
```

`text` is the intent's text, or a claim's if there's no intent.

### Reach

```json
{ "from": "slots/capacity", "kind": "triggers", "to": "waitlist/offer", "depth": 2, "path": [ ... ] }
```

A link, plus its `depth` from the subject asked about and the `path` of links
that reaches it.

### States

```json
{
  "targets": { "bookings/cancel": "settled", "payments/refund#card": "stale-claim" },
  "links": [{ "from": "bookings/cancel", "kind": "changes", "to": "loyalty/points", "state": "improvement" }]
}
```

### Subject view

```json
{
  "id": "bookings/cancel",
  "kind": "subject",
  "parent": "bookings",
  "children": [],
  "intent": { "text": "The visitor can cancel the booking.", "given": ["The slot starts more than 24 hours from now."] },
  "tags": [],
  "side-effects": [],
  "retired": false,
  "references": [],
  "claims": [{ "build": "legacy-web", "same-as-intent": true, "links-claimed": true }],
  "links-out": [{ "from": "bookings/cancel", "kind": "triggers", "to": "payments/refund", "records": ["intended", "claimed"] }],
  "links-in": [],
  "states": [{ "build": "legacy-web", "target": "bookings/cancel", "state": "settled" }]
}
```

- `kind` is `subject` or `invariant`.
- Statements are always in the long form (RFC 0005).
- `claims` has one entry per build that claims the subject: `same-as-intent`,
  a `claim` statement, `source` if there is one, and whether the build lists
  the subject's links (`links-claimed`).
- `records` on a link lists `intended`, `claimed`, or both, for the build
  asked about. An empty list means the link was observed but nobody recorded
  it.

## Over MCP

An MCP server offers each query as a tool with the query's name. The tool's
input properties are the query's inputs, plus `folder` (or the server's own
way of naming a product). `compare` takes `before` and `after`. Every tool is
annotated as read-only.

A tool returns its answer as one text content item holding the JSON. A
`describe` that finds nothing returns an error result.

## Conformance

An implementation conforms when, for every product in `examples/`, its
`states` and `flags` give exactly what the product's `expected.yaml` lists.
`expected.yaml` uses a link's kind as its key (`changes: loyalty/points`),
which reads more naturally in YAML. It maps one-to-one to the answer shape
above.

## Drawbacks

- Answer shapes become a compatibility surface. Adding a key is a minor
  change, while renaming or removing one is breaking (RFC 0002's versioning).
- Kebab-case keys are awkward in some languages' object syntax. Consistency
  with the files matters more: an agent reading `same-as-intent` in a file
  should see the same key in an answer.

## Alternatives

- **A protocol of its own,** with its own transport like LSP. That's more
  control, but it means more to build, and agents already speak MCP.
- **MCP only,** with no transport-neutral definition. That's simpler, but it
  ties the standard to one transport, and a library or editor couldn't
  conform without pretending to be an MCP server.
- **camelCase answers,** as most JSON APIs use. Rejected for the consistency
  reason above.

## Changes to other RFCs

- **0001:** the RFC table gains this RFC.
- **0003:** the conformance kit includes `expected.yaml` for each example.

## Open questions

- **Writing.** Should there be queries that write, such as recording a
  report, proposing a candidate intent (RFC 0004), or updating a claims set?
  An agent writes an intent only on a person's instruction
  ([RFC 0008](0008-confirming-on-instruction.md)).
- **Publishing answer schemas.** Should the answer shapes be published as
  JSON Schemas beside the file schemas?
- **Products beyond a folder.** Should the standard say how a product is
  named over MCP (a path, a URI, a registry ID), or leave it to servers?
- **Subscriptions.** Should a client be able to watch a product for new
  flags as files change?
