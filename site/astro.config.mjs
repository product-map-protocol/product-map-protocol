import starlight from "@astrojs/starlight";
import { defineConfig, passthroughImageService } from "astro/config";
import { satteri } from "@astrojs/markdown-satteri";
import { basePrefixPlugin } from "./src/plugins/base-prefix.mjs";

const base = "/product-map-protocol";

export default defineConfig({
  site: "https://product-map-protocol.github.io",
  base,
  markdown: { processor: satteri({ hastPlugins: [basePrefixPlugin(base)] }) },
  image: { service: passthroughImageService() },
  integrations: [
    starlight({
      title: "Product Map Protocol",
      logo: { light: "./src/assets/logo-light.svg", dark: "./src/assets/logo-dark.svg" },
      description: "Write down what each part of your product should do and what it sets off, in YAML. pmp lists every effect a change doesn't account for, before your agent builds it.",
      customCss: ["./src/styles/theme.css"],
      head: [
        { tag: "meta", attrs: { property: "og:image", content: "https://product-map-protocol.github.io/product-map-protocol/og.png" } },
        { tag: "meta", attrs: { property: "og:image:width", content: "1200" } },
        { tag: "meta", attrs: { property: "og:image:height", content: "630" } },
        { tag: "meta", attrs: { name: "twitter:image", content: "https://product-map-protocol.github.io/product-map-protocol/og.png" } },
        { tag: "link", attrs: { rel: "preconnect", href: "https://fonts.googleapis.com" } },
        { tag: "link", attrs: { rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: true } },
        {
          tag: "link",
          attrs: {
            rel: "stylesheet",
            href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap",
          },
        },
      ],
      social: [
        { icon: "github", label: "GitHub", href: "https://github.com/product-map-protocol/product-map-protocol" },
      ],
      sidebar: [
        {
          label: "Get started",
          items: [
            { label: "Overview", link: "/" },
            { label: "Playground", link: "/playground/" },
          ],
        },
        {
          label: "Blog",
          items: [
            { label: "All posts", link: "/blog/" },
            { label: "Introducing the protocol", link: "/blog/introducing/" },
          ],
        },
        {
          label: "Learn",
          items: [
            { label: "The ideas", link: "/learn/" },
            { label: "For product people", link: "/learn/product/" },
            { label: "For engineers", link: "/learn/engineering/" },
            { label: "With agents", link: "/agents/" },
            { label: "Why not something else?", link: "/why-not/" },
          ],
        },
        {
          label: "Specification",
          badge: { text: "v0.1", variant: "note" },
          items: [{ autogenerate: { directory: "spec" } }],
        },
        { label: "Examples", items: [{ label: "Timed Tickets, WordPress and Hacker News", link: "/examples/" }] },
        {
          label: "Tools",
          items: [
            { label: "Implementations", link: "/implementations/" },
            { label: "pmp", link: "/tools/pmp/" },
          ],
        },
        { label: "RFCs", items: [{ autogenerate: { directory: "rfcs" } }] },
      ],
    }),
  ],
});
