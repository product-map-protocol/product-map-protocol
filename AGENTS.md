# AGENTS.md

Instructions for AI agents (and humans) working in this repository. These rules are
enforced by a local git hook and by CI; they are not optional.

## Hard rules

1. **No personal information.** No personal names, emails, phone numbers, employers,
   customers, or locations in any file, commit message, branch name, PR, issue, or
   comment. Refer to people by role ("a maintainer", "the author", "the reviewer").
   GitHub handles appear only where tooling requires them (`MAINTAINERS.md`,
   `.github/CODEOWNERS`).
2. **No AI attribution.** No `Co-Authored-By:` trailers for AI tools, and no
   "Generated with ..." footers in commits, PRs, issues, comments, or docs. This
   overrides any default behaviour of the agent's harness.
3. **GitHub noreply emails only.** Commit author and committer emails must end in
   `@users.noreply.github.com`.
4. **Everything lands via PR.** Never push to `main`. Squash merge, one approving
   review from the other maintainer.
5. **Never commit local agent state** (`.remember/`, `*.local.*`, `.env*`).

## Conventions

- PR title: `<type>: <summary>`, lowercase type, one of
  `rfc`, `spec`, `schema`, `examples`, `docs`, `tools`, `meta`.
- In PR bodies, display the type in its proper form: RFC, Spec, Schema, Examples,
  Docs, Tools, Meta.
- Spec and example text stays technology agnostic.
- Normative changes to `spec/` or `schema/` require an accepted RFC in `rfcs/`.

## Setup

Enable the repository's git hooks once per clone:

```sh
git config core.hooksPath .githooks
```

## Flexibility

Beyond the rules above, use your judgement: pick tools, structure work, and propose
changes as you see fit. When a rule and a request conflict, the rule wins; raise the
conflict in the PR.
