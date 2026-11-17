# Tools

| Path | Does |
|---|---|
| [`core/`](core/) | Loads a product's files, builds the graph of subjects and links, and works out states, flags and lints |
| [`validate/`](validate/) | Validates files against the JSON Schemas |

`core` is a TypeScript package. Node 24 and pnpm 11 run it with no build
step:

```sh
cd tools
pnpm install
pnpm typecheck
pnpm test
```
