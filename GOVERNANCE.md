# Governance

## Maintainers

Maintainers are listed in [MAINTAINERS.md](MAINTAINERS.md). They review and
merge PRs, decide on RFCs, and look after the project's process.

## Decisions

- **With two maintainers**, decisions need both to approve.
- **With three or more**, decisions need a majority.
- **Lazy consensus.** A proposal with no objection is accepted once its time
  box ends: 7 days for docs, 14 days for spec, schema and governance changes.
  The time box starts when the PR is marked ready for review.
- **Status quo on disagreement.** If maintainers can't agree, nothing changes.
  The proposal can come back with new arguments.

## Until there are two maintainers

While there is only one maintainer, the review rule in
[CONTRIBUTING.md](CONTRIBUTING.md) can't be met and there is no one to wait
for. During that time the maintainer may merge their own PRs once CI passes,
and the time boxes above don't apply. This section is removed when a second
maintainer joins, and before the repository goes public.

## Changing maintainers

- **Adding a maintainer** needs a unanimous vote of current maintainers.
- **Emeritus.** A maintainer can step back at any time, and becomes emeritus.
  Emeritus maintainers are thanked in `MAINTAINERS.md` and have no vote.

## Changing this document

Changes to governance start as an RFC and use the 14-day time box.
