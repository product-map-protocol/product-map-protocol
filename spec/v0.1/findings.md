# Findings

A **finding** is something a tool reports about a product's files. Each has a
**code** and a **level**:

- `error`: the files are invalid;
- `warning`: a person should look;
- `info`: worth knowing, with nothing to fix.

A conforming tool raises every finding below that applies, with exactly this
code and level. The wording of the message is up to the tool. Whether a
warning blocks a merge is up to each project.

## Reading files

| Code | Level | Raised when |
|---|---|---|
| `invalid-yaml` | error | A file isn't valid YAML |
| `unknown-file` | error | A file's first key isn't `spec`, `claims` or `observations` |
| `kind-mismatch` | error | A file's extension doesn't match its first key |
| `schema` | error | A file fails its schema. One finding per problem |
| `root-spec` | error | There are spec files, but not exactly one root |
| `missing-spec-file` | error | The root lists a file that's missing or invalid |
| `unlisted-spec-file` | warning | A spec file isn't listed in the root's `files` |
| `duplicate-claims-set` | error | Two claims sets name the same build |

## Rules across files

These are the rules the schemas can't express.

| Code | Level | Raised when |
|---|---|---|
| `duplicate-id` | error | A subject or invariant ID is declared twice, or a top-level subject and an invariant share one |
| `duplicate-term`, `duplicate-tag`, `duplicate-link-kind` | error | One is declared twice across spec files |
| `missing-parent` | error | A prefix of a subject's ID isn't a subject in the spec or any claims set |
| `undeclared-tag` | error | A subject or invariant uses a tag that isn't declared |
| `placeholder-mismatch` | error | An examples row misses a placeholder, or gives a value no placeholder uses |
| `same-as-intent-without-intent` | error | A claims set entry says `same-as-intent` where the spec has no intent |
| `evidence-kind-not-invariant` | error | A result for something other than an invariant has an `evidence-kind` |
| `dangling-link` | error | A link's target isn't a subject anywhere |
| `undeclared-link-kind` | error | A link's kind is neither core nor declared |
| `duplicate-link` | error | A subject lists the same link identity twice in one file |
| `malformed-link` | error | An observed link doesn't have exactly one kind key |

## Flags in one build

These describe one build, as of a moment.

| Code | Level | Raised when |
|---|---|---|
| `link-mismatch` | warning | An intended link and the build's claim differ. The message says what its state means |
| `unrecorded-link` | warning | A link was observed matching, but no intended or claimed link has its identity |

## Flags across a change

A change compares two snapshots: two versions of the spec, or two versions of
one build's claims set. A subject is **touched** when the change adds it, or
alters its statement or its links. Given a build, a subject the build already
claims isn't added by a spec change that first mentions it. It's touched only
by what the change gives it: links alone are a links-only change, and an
intent is a statement change.

Downstream is traced as the [model](model.md#links) defines it. Given a build,
a spec change is traced through that build's claimed links as well as the
intended ones, so planning a step in a product whose links are only claimed
still shows what the step comes before.

| Code | Level | Raised when |
|---|---|---|
| `unlinked-downstream-effect` | warning | A touched subject has an effect downstream that it doesn't link to itself, and that the change makes relevant |
| `claimed-link-removed` | warning | A claims set change removes a link |
| `intended-link-removed` | info | A spec change removes a link |

Which downstream effects are relevant depends on the change:

- **The subject was added, or its statement changed:** every effect
  downstream of it.
- **Only its links changed:** the effects downstream of it now that weren't
  before.

Effects are listed nearest first, each with the path of links that reaches
it. For each one, whoever makes the change decides whether to link to it,
because the subject affects it, or to leave it. These flags belong to the
change. They're never written into the spec, and they don't come back once
the change is accepted.

A claimed link that disappears is always `claimed-link-removed`, never a
deliberate drop. Only a person removing an intended link from the spec drops
it on purpose.
