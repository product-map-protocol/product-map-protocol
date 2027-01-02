# Site

The standard's website, built with [Starlight](https://starlight.astro.build).
It presents `spec/`, `rfcs/`, `examples/` and the `pmp` README, copied in at
build time by `scripts/sync.ts`, and hosts the visualizer as a live demo. The
sync also asks the built `pmp mcp` for its tools and skills, and writes
them as tables into `src/generated/` for the agents page. The pages written
for the site are the ones in `src/content/docs/` that the sync doesn't
create: the home page, the playground, using it with agents, and the
comparison.

Build the visualizer first, then the site:

```sh
cd ../tools && pnpm install && pnpm --filter @product-map-protocol/pmp build
cd ../site && pnpm install && pnpm dev
```

`pnpm build` writes the static site to `dist/`.

The site is hosted on GitHub Pages at
<https://product-map-protocol.github.io/product-map-protocol/>, deployed by
`.github/workflows/pages.yml`. It is served from a sub-path, so root-absolute
links in pages are prefixed with `base` by `src/plugins/base-prefix.mjs`.

`public/650340a8d71535285f5e2c7a129520ed.txt` is the site's
[IndexNow](https://www.indexnow.org/documentation) key. Bing, Yandex, Naver
and Seznam read it to check that a list of changed pages came from this site.
It is public by design. Keep the file: without it, those search engines ignore
the lists.
