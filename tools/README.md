# Tools

| Path | Does |
|---|---|
| [`core/`](core/) | Loads a product's files, builds the graph of subjects and links, and works out states, flags and lints |
| [`cli/`](cli/) | Runs `core` from the command line, with JSON output for agents and CI |

Both are TypeScript. Node 24 and pnpm 11 run them with no build step:

```sh
cd tools
pnpm install
pnpm typecheck
pnpm test
node cli/src/main.ts validate ../examples/timed-tickets
```
