# Tools

| Path | Package | Does |
|---|---|---|
| [`core/`](core/) | `core` | Loads a product's files, builds the graph of subjects and links, and works out states, flags and lints |
| [`pipviz/`](pipviz/) | `product-intents-visualizer` | The `pipviz` command: the visualizer, checks, diffs, queries and an MCP server, all over `core` |

Both are TypeScript. In this workspace, Node 24 and pnpm 11 run them with no
build step:

```sh
cd tools
pnpm install
pnpm typecheck
pnpm test
PRODUCT=../examples/timed-tickets pnpm visualise
```

`pipviz` is built into a single file for other projects to use; see
[`pipviz/`](pipviz/README.md).
