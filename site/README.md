# Site

The standard's website, built with [Starlight](https://starlight.astro.build).
It presents `spec/`, `rfcs/`, `examples/` and the `pipviz` README, copied in at
build time by `scripts/sync.ts`, and hosts the visualizer as a live demo. The
sync also asks the built `pipviz mcp` for its tools and skills, and writes
them as tables into `src/generated/` for the agents page. The pages written
for the site are the ones in `src/content/docs/` that the sync doesn't
create: the home page, the playground, using it with agents, and the
comparison.

Build the visualizer first, then the site:

```sh
cd ../tools && pnpm install && pnpm --filter product-intents-visualizer build
cd ../site && pnpm install && pnpm dev
```

`pnpm build` writes the static site to `dist/`.
