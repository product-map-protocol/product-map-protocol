# Conformance

## Tools

A tool that reads a product's definition conforms to version 0.1 when:

- it rejects every file the schemas in
  [`schema/v0.1/`](../../schema/v0.1/) reject;
- it raises the [findings](findings.md) that apply, with the right codes and
  levels;
- for every product in [`examples/`](../../examples/), the `states` and
  `flags` it works out are exactly those listed in the product's
  `expected.yaml`, as of the moment that file names;
- for every case in the suite's `states/` folder, the `states` it works out
  match each answer listed, with and without a `revision`; and
- any [queries](queries.md) it answers, it answers in the shapes given.

`expected.yaml` writes each link with its kind as the key, such as
`changes: loyalty/points`, because that reads more naturally in YAML. It maps
one-to-one to the link shape in [Queries](queries.md).

The [conformance suite](../../conformance/v0.1/) holds the files for the
schema, findings and `states/` checks, and `examples/` the rest. `pmpviz conform` runs all of them
against any tool that answers [queries over MCP](queries.md#over-mcp). The
reference implementation in [`tools/core`](../../tools/core/) runs the same
files in its tests.

## Verifiers

A verifier conforms when, across repeated runs against a reference product,
it:

- reproduces the expected observations and the expected readings of each
  mismatch;
- reports `unstable`, not `matches` or `does-not-match`, where runs disagree;
- reports `inconclusive` for a check that can't fail; and
- follows the rules in [Verification](verification.md), including the safety
  rules.

The reference products for verifiers, including variants whose data changes
mid-run and whose checks can't fail, aren't published yet.
