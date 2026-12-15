# Security

Report vulnerabilities privately through GitHub: open the repository's
**Security** tab and choose **Report a vulnerability**. Don't open a public
issue.

In scope: the schemas, the tools and the reference skills, including any
way the standard could lead a verifier to change a production system or leak
evidence that should have been stored by reference.

## Supported versions

Only the latest minor version of `@product-map-protocol/pmp` receives security
fixes.

## What to expect

- Maintainers aim to acknowledge and triage reports within 7 days.
- High-severity issues are fixed or mitigated within 30 days.
- Disclosure is coordinated: once a fix is released, maintainers publish a
  security advisory. Reporters are credited if they want to be.

## Verifying a release

Only versions published from CI carry [npm provenance](https://docs.npmjs.com/generating-provenance-statements),
which links the package to the workflow run and commit that built it. That
is version 0.1.1 and later. Earlier versions have none.
