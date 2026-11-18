import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";

const ROOT = join(import.meta.dirname, "../..");
const DOCS = join(import.meta.dirname, "../src/content/docs");
const REPOSITORY = "https://github.com/linearza/product-intents-protocol/blob/main/";

interface Page {
  from: string;
  to: string;
  route: string;
  sidebar?: { label?: string; order: number };
}

const SPEC_ORDER = ["README.md", "model.md", "files.md", "findings.md", "verification.md", "queries.md", "conformance.md"];

const pages: Page[] = [];
const add = (from: string, to: string, sidebar?: Page["sidebar"]) => {
  const route = `/${to.replace(/(^|\/)index\.md$/, "$1").replace(/\.md$/, "/")}`;
  pages.push({ from, to, route, ...(sidebar && { sidebar }) });
};

for (const file of readdirSync(join(ROOT, "spec/v0.1")).filter((name) => name.endsWith(".md"))) {
  const order = SPEC_ORDER.indexOf(file);
  add(`spec/v0.1/${file}`, `spec/${file === "README.md" ? "index.md" : file}`, {
    ...(file === "README.md" && { label: "Overview" }),
    order: order === -1 ? SPEC_ORDER.length : order,
  });
}
const rfcs = readdirSync(join(ROOT, "rfcs")).filter((name) => /^\d{4}-.+\.md$/.test(name) && !name.startsWith("0000"));
for (const file of rfcs) {
  const heading = /^# RFC (\d{4}): ([^—\n]+)/m.exec(readFileSync(join(ROOT, "rfcs", file), "utf8"));
  add(`rfcs/${file}`, `rfcs/${file}`, { label: heading ? `${heading[1]} ${heading[2]!.trim()}` : file, order: 1 });
}
add("examples/README.md", "examples/index.md");
add("tools/pipviz/README.md", "tools/pipviz.md");

const routeOf = new Map(pages.map((page) => [page.from, page.route]));

function rewrite(markdown: string, from: string): string {
  return markdown.replace(/\]\(([^)\s]+)\)/g, (whole, target: string) => {
    if (/^[a-z]+:|^#|^\//.test(target)) return whole;
    const [path, anchor] = target.split("#");
    const resolved = posix.normalize(posix.join(posix.dirname(from), path!));
    const route = routeOf.get(resolved) ?? routeOf.get(posix.join(resolved, "README.md"));
    const hash = anchor ? `#${anchor}` : "";
    return `](${route ? route + hash : REPOSITORY + resolved + hash})`;
  });
}

function page(from: string, sidebar?: Page["sidebar"]): string {
  const text = readFileSync(join(ROOT, from), "utf8");
  const heading = /^# (.+)\n+/.exec(text);
  const title = heading ? heading[1]!.trim() : from;
  const body = heading ? text.slice(heading.index + heading[0].length) : text;
  const fields = { title, ...(sidebar && { sidebar }), editUrl: `${REPOSITORY.replace("/blob/", "/edit/")}${from}` };
  const front = Object.entries(fields)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join("\n");
  return `---\n${front}\n---\n\n${rewrite(body, from)}`;
}

for (const folder of ["spec", "rfcs", "examples", "tools"]) rmSync(join(DOCS, folder), { recursive: true, force: true });
for (const { from, to, sidebar } of pages) {
  mkdirSync(dirname(join(DOCS, to)), { recursive: true });
  writeFileSync(join(DOCS, to), page(from, sidebar));
}

const status = (file: string) => /\*\*Status:\*\*\s*(\w+)/.exec(readFileSync(join(ROOT, "rfcs", file), "utf8"))?.[1];
const rfcIndex = [
  "---",
  'title: "RFCs"',
  "sidebar: { label: \"All RFCs\", order: 0 }",
  'description: "How the standard changes: each decision as a proposal, with its status."',
  "---",
  "",
  "Every change to the standard starts as an RFC. Accepted RFCs are folded into the",
  "[specification](/spec/); the RFC keeps the reasoning.",
  "",
  "| RFC | Status |",
  "|---|---|",
  ...rfcs.map((file) => {
    const title = /^# (.+)$/m.exec(readFileSync(join(ROOT, "rfcs", file), "utf8"))![1]!;
    return `| [${title}](${routeOf.get(`rfcs/${file}`)}) | ${status(file) ?? ""} |`;
  }),
  "",
].join("\n");
writeFileSync(join(DOCS, "rfcs/index.md"), rfcIndex);

const demo = join(ROOT, "tools/pipviz/dist/app");
if (!existsSync(join(demo, "index.html"))) {
  throw new Error(`No visualizer build in ${relative(process.cwd(), demo)}. In tools/, run: pnpm --filter product-intents-visualizer build`);
}
rmSync(join(import.meta.dirname, "../public/demo"), { recursive: true, force: true });
cpSync(demo, join(import.meta.dirname, "../public/demo"), { recursive: true });

console.log(`Synced ${pages.length + 1} pages and the demo.`);
