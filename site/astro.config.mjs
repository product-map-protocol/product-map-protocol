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
      description: "An open YAML format for writing down how each part of a product should behave and what it sets off, so a tool can list what a change reaches.",
      customCss: ["./src/styles/theme.css"],
      head: [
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
            { label: "pmpviz", link: "/tools/pmpviz/" },
          ],
        },
        { label: "RFCs", items: [{ autogenerate: { directory: "rfcs" } }] },
      ],
    }),
  ],
});
