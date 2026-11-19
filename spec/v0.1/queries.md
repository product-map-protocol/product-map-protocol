# Queries

Queries are the questions any tool can ask of a product's definition. A tool
that answers them must answer in exactly the shapes below, so that tools can
replace one another.

## The queries

Each query reads one **product**: its spec, plus any claims sets and reports.
How a product is found, whether in a folder, a repository or at a URL, is up
to the tool.

| Query | Asks | Inputs | Answers with |
|---|---|---|---|
| `validate` | Are the files right? | product | Findings: everything under "Reading files" and "Rules across files" in [Findings](findings.md) |
| `search` | Where does something live? | product, `query` | Matches |
| `describe` | What is this subject? | product, `subject`, `build`?, `as-of`?, `revision`? | A subject view, or not found |
| `downstream` | What does this affect? | product, `subject`, `build`? | Reaches |
| `states` | Where does a build stand? | product, `build`, `as-of`?, `revision`? | States |
| `flags` | What needs looking at? | product, `build`, `as-of`?, `revision`? | Findings: "Flags in one build" |
| `compare` | What did a change miss? | `before`, `after`, `build`? | Findings: "Flags across a change", for the spec and, given `build`, its claims set |

- `as-of` is an RFC 3339 timestamp. Left out, it's the moment of the query.
- `revision` is a revision of `build`, and needs it. Given, only observations
  from reports that name it count, as [States](model.md#states) describes.
- Where `build` is optional and left out, only the spec's intended links are
  used.
- Every query only reads.

**`search`** returns the subjects for which every word of `query` appears,
ignoring case, in the ID or in a statement's text, preconditions or example
values. A word found in the ID scores 2, and a word found only in statements
scores 1. Results are ordered by score, highest first, then by ID.

## Answers

Answers are JSON with kebab-case keys. Optional keys are left out, never set
to `null`.

**Link**, in every answer that holds one:

```json
{ "from": "bookings/cancel", "kind": "triggers", "to": "notifications/cancellation-email", "within": "5 minutes" }
```

**Finding:** `code`, `level` and `message`, plus `file`, `subject`, `link`
and `path` (a list of links) where they apply.

**Match:** `id`, `text` (the intent's text, or a claim's if there's no
intent) and `score`.

**Reach:** a link, plus `depth` and `path`, the links from the subject asked
about.

**States:** `targets`, mapping every subject, row and invariant to its state,
and `links`, a list of links each with a `state`.

**Subject view:**

| Key | Holds |
|---|---|
| `id`, `kind` | The ID, and `subject` or `invariant` |
| `parent`, `children` | Its place in the tree |
| `intent` | Its intent, in the long form |
| `tags`, `side-effects`, `retired`, `references` | As in the spec. `references` is empty when there are none |
| `claims` | One entry per build that claims it: `build`, `same-as-intent`, `claim`, `source`, `revision` (the claims set's), and `links-claimed` (whether the build lists its links) |
| `links-out`, `links-in` | Its links for the build asked about, each with `records`: `intended`, `claimed`, both, or none for a link only observed |
| `states` | Entries of `build`, `target` and `state`, for every build, with the `revision` of the newest recent observation of the target where its report names one. `revision` applies to the build asked about only |

## Over MCP

An MCP server offers each query as a tool with the query's name, and the
query's inputs as the tool's input properties, plus a property naming the
product. Every tool is marked read-only. A tool returns its answer as one
text item holding the JSON. A `describe` that finds nothing returns an error.
