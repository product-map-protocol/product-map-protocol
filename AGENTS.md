# AGENTS.md

Essentials for AI agents working in this repository. Humans: see
[CONTRIBUTING.md](CONTRIBUTING.md).

## What this is

A standard for describing product behaviour, independent of any technology.
It is a format, not a test framework, a code generator or a domain model.
Read [`spec/v0.1/`](spec/v0.1/README.md) before changing anything normative.

## The three records

| Record | Says | Belongs to |
|---|---|---|
| **Intent** | How we want it to behave | The product |
| **Claim** | How we believe it currently behaves | One build |
| **Observation** | It was seen true or false, at this time, with this evidence | One build, one moment |

When intent and claim differ, the latest observation tells you what kind of
problem you have:

| Observation matches | Meaning |
|---|---|
| The claim | **Improvement** to build |
| The intent | **Stale claim**: update it |
| Neither | **Bug**, or our understanding is wrong |

## Hard rules

1. **Agents never decide intents.** Write an intent, or turn a claim into one,
   only when a person explicitly tells you to, after showing them exactly what
   will be written and every effect it leaves unaccounted for
   ([RFC 0008](rfcs/0008-confirming-on-instruction.md)).
2. **No personal information.** No names, emails, employers, customers or
   locations anywhere, including commits, branches, PRs, issues and comments.
   The only exceptions are GitHub handles in `MAINTAINERS.md` and
   `.github/CODEOWNERS`. Refer to people by role.
3. **No AI attribution.** No `Co-Authored-By:` trailers for AI tools and no
   "Generated with" footers in commits, PRs, issues or docs.
4. **GitHub noreply emails only** for commit author and committer. CI rejects
   anything else.
5. **Never commit local agent or editor state** (`.remember/`, `*.local.*`,
   `.env*`).
6. **Evidence with personal or customer data is stored by reference**, never
   inline in an observation, the repository or its history.

## Writing statements and examples

- Statements stay technology agnostic: no languages, frameworks, selectors,
  endpoints or databases.
- Claims describe the product, not the code: no function names, routes or
  selectors.
- Never compare statements at different levels of detail. More detail goes in
  a child subject.
- Keep claimed links current, and record every link you observe, including
  ones nobody asked about. Never remove a claimed link to make a flag go
  away ([RFC 0006](rfcs/0006-links-and-effects.md)).
- Examples use fictional, generic products and domains.

## Layout

See the table in [README.md](README.md#layout). Each normative fact has one
home: `spec/` for rules, `schema/` for structure. `site/` presents them and
never restates them.

## Pull requests

Title: `<type>: <summary>`, where type is one of `rfc`, `spec`, `schema`,
`examples`, `docs`, `tools` or `meta`. Fill in the PR template. Changes to the
model, schema or governance start as an RFC.

## Validation

```sh
pipx run yamllint --strict .
cd tools
pnpm install
pnpm format:check && pnpm typecheck && pnpm test
pnpm --filter product-intents-visualizer build
node pipviz/dist/pipviz.js check --product ../examples/timed-tickets
```
