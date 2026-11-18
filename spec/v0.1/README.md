# Product Intents Protocol, version 0.1

A standard for describing how a product behaves. It keeps three records about
the product apart: what it should do, what a build is believed to do, and what
a build was seen to do. Because they're kept apart, any disagreement between
them is a specific piece of work, not a guess.

This folder is the normative text. Where it and an RFC differ, this text wins.
The JSON Schemas in [`schema/v0.1/`](../../schema/v0.1/) define the exact
structure of each file. This text defines what the files mean and what tools
must do with them.

| Part | Covers |
|---|---|
| [Model](model.md) | Subjects, the tree, the three records, links, states |
| [Files](files.md) | Spec files, claims sets and reports, and how values are written |
| [Verification](verification.md) | Results, evidence, negative controls, and checking safely |
| [Findings](findings.md) | Every error, warning and flag a tool reports |
| [Queries](queries.md) | The questions tools answer, and the shape of each answer |
| [Conformance](conformance.md) | What a conforming tool and verifier must do |

## Reading this text

**Must** and **must not** are requirements. **Should** is a strong default
that a tool may depart from with a reason. Everything else describes.

Examples use the fictional product in
[`examples/timed-tickets/`](../../examples/timed-tickets/).

## Status

Version 0.1 is a pre-release. Before 1.0, a minor version may break
compatibility ([VERSIONING.md](../../VERSIONING.md)). It was settled in
RFCs [0001](../../rfcs/0001-foundation.md),
[0002](../../rfcs/0002-spec-and-claims-format.md),
[0003](../../rfcs/0003-observations-and-verification.md),
[0005](../../rfcs/0005-vocabulary.md),
[0006](../../rfcs/0006-links-and-effects.md),
[0007](../../rfcs/0007-queries.md) and
[0008](../../rfcs/0008-confirming-on-instruction.md). How a definition is first built from an
existing product ([RFC 0004](../../rfcs/0004-bootstrapping.md)) isn't part of
it yet.
