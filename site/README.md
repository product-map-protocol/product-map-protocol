# Site

The standard's website, built with [Starlight](https://starlight.astro.build).
It presents `spec/`, `rfcs/`, `examples/` and the `pipviz` README, copied in at
build time by `scripts/sync.ts`, and hosts the visualizer as a live demo. The
pages written for the site are the ones in `src/content/docs/` that the sync
doesn't create: the home page, the playground and the comparison.

Build the visualizer first, then the site:

```sh
cd ../tools && pnpm install && pnpm --filter product-intents-visualizer build
cd ../site && pnpm install && pnpm dev
```

`pnpm build` writes the static site to `dist/`.
