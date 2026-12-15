# Contributing

Thanks for helping. The standard is at version 0.1, a pre-release: its
normative text is in [`spec/v0.1/`](spec/v0.1/README.md), and changes to it
start in [`rfcs/`](rfcs/).

## What needs an RFC

Anything that changes the model, the schema or governance starts as an RFC.
Copy [`rfcs/0000-template.md`](rfcs/0000-template.md) to the next free number
and open a PR. Typos, docs, examples and tooling don't need one.

## Pull requests

- **Title:** `<type>: <summary>`, with a lowercase type:

  | Type | For |
  |---|---|
  | `rfc` | A new RFC or a change to one |
  | `spec` | Normative spec text in `spec/` |
  | `schema` | JSON Schemas in `schema/` |
  | `examples` | `examples/` |
  | `docs` | The docs site and other prose |
  | `tools` | `tools/`, `agents/` and CI |
  | `meta` | Repository setup, governance and community files |

- Fill in the PR template.
- Every change goes through a PR. A PR needs one approving review from a
  maintainer other than the author, and passing CI.
- PRs are rebased onto `main`, so each commit lands as you wrote it. Give
  every commit a `<type>: <summary>` subject too, and tidy the branch before
  asking for review.
- Every spec or schema change adds an entry to [CHANGELOG.md](CHANGELOG.md).

## Privacy

These are enforced, not suggestions:

- Commit with your GitHub noreply email
  (`<id>+<handle>@users.noreply.github.com`). CI checks every commit.
- No personal names, emails, employers, customers or locations anywhere in the
  repository, its history, PRs or issues. GitHub handles in `MAINTAINERS.md`
  and `.github/CODEOWNERS` are the only exception.
- No AI co-author trailers or tool attribution footers.
- Examples use fictional, generic products.
- Evidence that contains personal or customer data is stored by reference to
  the system that produced it, never inline.
- Report security issues privately; see [SECURITY.md](SECURITY.md).

## Licensing

Inbound licensing is the same as outbound:

- Schema, tooling and examples: [Apache-2.0](LICENSE).
- Spec text and docs: [CC BY 4.0](LICENSE-docs).

By contributing to normative text (`spec/`, `schema/`, or RFCs once accepted),
you also grant a royalty-free patent licence on the terms of section 3 of
Apache-2.0. There is no CLA and no DCO sign-off.

## Releasing

`@product-map-protocol/pmp` is published to npm from a version tag.

1. Bump `version` in `tools/pmp/package.json` in a PR, and merge it.
2. A maintainer tags the merge commit and pushes the tag:
   `git tag vX.Y.Z && git push origin vX.Y.Z`.

The `release` workflow checks that the tag matches the package version, runs
the same checks as CI, publishes with npm trusted publishing and attaches the
tarball to a GitHub release.

3. Once the release is published, open a PR that sets the version in
   `agents/.mcp.json` (`@product-map-protocol/pmp@X.Y.Z`) to the one just
   released. It pins what agents run through `npx`, so it only moves when a
   maintainer chooses.

## Running validation

```sh
pipx run yamllint --strict .
cd tools
pnpm install
pnpm format:check && pnpm typecheck && pnpm test
pnpm --filter @product-map-protocol/pmp build
node pmp/dist/pmp.js check --product ../examples/timed-tickets
```

## Code of Conduct

Participation is covered by the [Code of Conduct](CODE_OF_CONDUCT.md).
