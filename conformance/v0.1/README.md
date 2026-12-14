# Conformance suite v0.1

Files for checking that a tool reads products the way
[Conformance](../../spec/v0.1/conformance.md) says it must. They're plain
YAML, so any implementation can use them, in any language.

| Folder | Holds | A conforming tool |
|---|---|---|
| [`schema/valid/`](schema/valid/) | Files the schemas accept, which together make one product | Raises no `schema` finding for them |
| [`schema/invalid/`](schema/invalid/) | One file per schema rule, each breaking it. The first line says how | Raises a `schema` finding for each file, read on its own |
| [`findings/`](findings/) | One small product per finding, with an `expected.yaml` listing what it raises | Raises exactly those findings, by code and level |
| [`states/`](states/) | Small products whose `expected.yaml` lists the states for one build, read in more than one way, such as at a given `revision` | Works out exactly those states for each answer |

The products in [`examples/`](../../examples/) complete the suite. Each one's
`expected.yaml` lists the states and flags a conforming tool works out for
every build.

## Running it

`pmp conform` runs the whole suite against any implementation that
answers [queries over MCP](../../spec/v0.1/queries.md#over-mcp). Give it the
command that starts your server:

```sh
npx @product-map-protocol/pmp conform -- your-server --stdio
```

It calls `validate`, `states` and `flags`, naming each product by its folder
in a `folder` property. It prints `ok` or `not ok` for each check, and exits 1
if any fails. Lists are compared as sets, so answers can come in any order.

To see it pass, run it against `pmp` itself:

```sh
npx @product-map-protocol/pmp conform -- npx -y @product-map-protocol/pmp mcp
```

The site's [implementations page](../../site/src/content/docs/implementations.mdx)
lists the tools that pass, and says how to add yours.
