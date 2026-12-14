# Product Map Protocol

A technology-agnostic, human-readable standard for describing product behaviour.

A product is described as a tree of subjects. Each subject can carry three kinds
of record:

- an **intent**: how we want it to behave;
- a **claim**: how we believe a particular build behaves;
- **observations**: timestamped evidence of how a build was seen to behave.

Comparing the three tells you whether a disagreement is a bug, a stale
description, or an improvement still to build. See
[RFC 0001](rfcs/0001-foundation.md) for the model.

More and more code is written by agents, and to change a product safely they
need to know what it's meant to do. This describes the product apart from the
technology it's built with, so the description outlives rewrites, and people
and agents work from the same copy. The [reference skills](agents/) and the
`pmpviz` MCP server let an agent explain a product, turn a change a person
asks for into the spec, and verify the result.

The repository holds three things:

- **The standard:** the file format, its rules and the queries tools answer
  (`spec/`, `schema/`, `conformance/`). It's what other tools implement.
- **The reference tools:** one implementation of the standard. That's the
  `core` library and `pmpviz`, which is the visualizer, a command line and an
  MCP server (`tools/`).
- **The agent skills:** guidance that helps agents use those tools. They
  aren't part of the standard (`agents/`).

Status: version 0.1, a pre-release. Start with the
[spec](spec/v0.1/README.md), then the [example](examples/).

## Layout

| Path | Holds |
|---|---|
| [`rfcs/`](rfcs/) | Proposals for the model, format, schema and governance |
| [`spec/`](spec/) | Normative spec text, one folder per version |
| [`schema/`](schema/) | JSON Schemas for spec files, claims sets and reports, versioned with `spec/` |
| [`examples/`](examples/) | Example products: a fictional one that shows every rule, and WordPress |
| [`conformance/`](conformance/) | The files a tool must read correctly to conform, and how to run them against yours |
| [`agents/`](agents/) | Reference skills for agents (non-normative), as a plugin and as MCP prompts |
| [`tools/`](tools/) | The reference library, and `pmpviz`: the command line, MCP server and visualizer |
| [`site/`](site/) | The website, with the live visualizer; it presents `spec/`, `rfcs/` and `examples/` |
| [`adr/`](adr/) | Decisions about the repository and tooling that don't need an RFC |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [GOVERNANCE.md](GOVERNANCE.md).

## Authors

[@linearza](https://github.com/linearza) and [@kylenathan](https://github.com/kylenathan).

## Licence

Schema, tooling and examples: [Apache-2.0](LICENSE). Spec text and docs:
[CC BY 4.0](LICENSE-docs).
