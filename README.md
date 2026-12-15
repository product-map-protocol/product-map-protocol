<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/src/assets/logo-dark.svg">
  <img src="site/src/assets/logo-light.svg" alt="Product Map Protocol logo" width="96">
</picture>

# Product Map Protocol

Ship the feature. Not the surprise. Map what each part of your product should do, and what it sets off, in YAML, and `pmp` lists every effect a change will cause before your agent writes a line.

[Docs site](https://product-map-protocol.github.io/product-map-protocol/) · [Learn](https://product-map-protocol.github.io/product-map-protocol/learn/) · [Spec](https://product-map-protocol.github.io/product-map-protocol/spec/) · [Launch post](https://product-map-protocol.github.io/product-map-protocol/blog/introducing/)

[![validate](https://img.shields.io/github/actions/workflow/status/product-map-protocol/product-map-protocol/validate.yml?branch=main&label=validate)](https://github.com/product-map-protocol/product-map-protocol/actions/workflows/validate.yml)
![spec version 0.1, pre-release](https://img.shields.io/badge/spec-v0.1%20%28pre--release%29-orange)
![licence: Apache-2.0 and CC BY 4.0](https://img.shields.io/badge/licence-Apache--2.0%20%2F%20CC%20BY%204.0-blue)

</div>

![The pmp visualizer showing the Timed Tickets example: cancelling a booking, and the refund, email, capacity and loyalty points it affects, with the intent and state of the selected subject alongside.](.github/assets/pmp-map.png)

An agent asked to change your product reads the code. The code shows what the
product does today. It doesn't say what the product is meant to do, or what
else depends on the part being changed, such as the email that goes to the
next visitor on the waitlist three links after a booking is cancelled. This
format records both, apart from the technology the product is built with, so
the description outlives rewrites and people and agents work from the same
copy. Draft a change and `pmp` follows the links from it and lists every effect
the change doesn't account for. The [reference skills](agents/) and the
`pmp` MCP server let an agent explain a product, turn a change a person
asks for into the spec, and verify the result.

A product is described as a tree of subjects. Each subject can carry three kinds
of record:

- an **intent**: how we want it to behave;
- a **claim**: how we believe a particular build behaves;
- **observations**: timestamped evidence of how a build was seen to behave.

Comparing the three tells you whether a disagreement is a bug, a stale
description, or an improvement still to build. See
[RFC 0001](rfcs/0001-foundation.md) for the model.

The repository holds three things:

- **The standard:** the file format, its rules and the queries tools answer
  (`spec/`, `schema/`, `conformance/`). It's what other tools implement.
- **The reference tools:** one implementation of the standard. That's the
  `core` library and `pmp`, which is the visualizer, a command line and an
  MCP server (`tools/`).
- **The agent skills:** guidance that helps agents use those tools. They
  aren't part of the standard (`agents/`).

## What a spec looks like

A subject has an `intent`, optionally a `given` and a `within`, and `links` to the subjects it affects. This is cancelling a booking, from [`examples/timed-tickets`](examples/timed-tickets/bookings.spec.yaml):

```yaml
spec: "0.1"
subjects:
  - id: bookings
    intent: A visitor can manage the bookings they've made.
  - id: bookings/cancel
    intent:
      text: The visitor can cancel the booking.
      given:
        - The slot starts more than 24 hours from now.
    links:
      - triggers: payments/refund
      - triggers: notifications/cancellation-email
        within: 5 minutes
      - changes: slots/capacity
      - changes: loyalty/points
```

## Try it

You need Node 24 or later. Clone the repository for the examples, then run the
reference tool, `pmp`, from npm:

```sh
git clone https://github.com/product-map-protocol/product-map-protocol.git
cd product-map-protocol
npx @product-map-protocol/pmp check --product examples/timed-tickets
npx @product-map-protocol/pmp view --product examples/timed-tickets
```

To keep it installed, run `npm i -g @product-map-protocol/pmp`, then use `pmp check`,
`pmp view` and the rest directly. To run it from source instead, you also need pnpm:

```sh
cd tools
pnpm install
pnpm --filter @product-map-protocol/pmp build
node pmp/dist/pmp.js check --product ../examples/timed-tickets
```

`check` prints "No findings." when the product is valid. `view` serves the visualizer at <http://localhost:4747/>, to this computer only, and the page loads nothing from third parties unless you add `--embeds`. The CLI and MCP server make no network calls. Or [open the playground](https://product-map-protocol.github.io/product-map-protocol/playground/) and use it in the browser.

Status: version 0.1, a pre-release. Start with the
[spec](spec/v0.1/README.md), then the [examples](examples/).

## Layout

| Path | Holds |
|---|---|
| [`rfcs/`](rfcs/) | Proposals for the model, format, schema and governance |
| [`spec/`](spec/) | Normative spec text, one folder per version |
| [`schema/`](schema/) | JSON Schemas for spec files, claims sets and reports, versioned with `spec/` |
| [`examples/`](examples/) | Example products: Timed Tickets, a fictional one that shows every rule, plus WordPress and Hacker News, mapped from the outside as real products |
| [`conformance/`](conformance/) | The files a tool must read correctly to conform, and how to run them against yours |
| [`agents/`](agents/) | Reference skills for agents (non-normative), as a plugin and as MCP prompts |
| [`tools/`](tools/) | The reference library, and `pmp`: the command line, MCP server and visualizer |
| [`site/`](site/) | The website, with the live visualizer; it presents `spec/`, `rfcs/` and `examples/` |
| [`adr/`](adr/) | Decisions about the repository and tooling that don't need an RFC |

## Questions and contributing

Ask questions, share ideas or show what you've mapped in
[Discussions](https://github.com/product-map-protocol/product-map-protocol/discussions).
Proposals and spec bugs go in [issues](https://github.com/product-map-protocol/product-map-protocol/issues/new/choose),
and security reports go through the [Security tab](SECURITY.md), privately.

To contribute, see [CONTRIBUTING.md](CONTRIBUTING.md) and [GOVERNANCE.md](GOVERNANCE.md).

## Authors

[@linearza](https://github.com/linearza) and [@kylenathan](https://github.com/kylenathan).

## Licence

Schema, tooling and examples: [Apache-2.0](LICENSE). Spec text and docs:
[CC BY 4.0](LICENSE-docs).
