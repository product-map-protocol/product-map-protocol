import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { dirname, join, posix, relative } from "node:path";

const ROOT = join(import.meta.dirname, "../..");
const DOCS = join(import.meta.dirname, "../src/content/docs");
const REPOSITORY = "https://github.com/product-map-protocol/product-map-protocol/blob/main/";

interface Page {
  from: string;
  to: string;
  route: string;
  sidebar?: { label?: string; order: number; badge?: { text: string; variant: string } };
  draft?: boolean;
}

const SPEC_ORDER = ["README.md", "model.md", "files.md", "findings.md", "verification.md", "queries.md", "conformance.md"];

const pages: Page[] = [];
const add = (from: string, to: string, sidebar?: Page["sidebar"], draft?: boolean) => {
  const route = `/${to.replace(/(^|\/)index\.md$/, "$1").replace(/\.md$/, "/")}`;
  pages.push({ from, to, route, ...(sidebar && { sidebar }), ...(draft && { draft }) });
};

for (const file of readdirSync(join(ROOT, "spec/v0.1")).filter((name) => name.endsWith(".md"))) {
  const order = SPEC_ORDER.indexOf(file);
  add(`spec/v0.1/${file}`, `spec/${file === "README.md" ? "index.md" : file}`, {
    ...(file === "README.md" && { label: "Overview" }),
    order: order === -1 ? SPEC_ORDER.length : order,
  });
}
const rfcs = readdirSync(join(ROOT, "rfcs")).filter((name) => /^\d{4}-.+\.md$/.test(name) && !name.startsWith("0000"));
const status = (file: string) => /\*\*Status:\*\*\s*(\w+)/.exec(readFileSync(join(ROOT, "rfcs", file), "utf8"))?.[1];
for (const file of rfcs) {
  const heading = /^# RFC (\d{4}): ([^—\n]+)/m.exec(readFileSync(join(ROOT, "rfcs", file), "utf8"));
  const draft = status(file) === "Draft";
  const label = heading ? `${heading[1]} ${heading[2]!.trim()}` : file;
  add(
    `rfcs/${file}`,
    `rfcs/${file}`,
    { label, order: 1, ...(draft && { badge: { text: "Draft", variant: "caution" } }) },
    draft,
  );
}
add("examples/README.md", "examples/index.md");
add("tools/pmp/README.md", "tools/pmp.md");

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

const DRAFT = ":::caution[Draft]\nThis RFC is still a draft. What it describes may change before it's accepted.\n:::\n\n";

function page(from: string, sidebar?: Page["sidebar"], draft?: boolean): string {
  const text = readFileSync(join(ROOT, from), "utf8");
  const heading = /^# (.+)\n+/.exec(text);
  const title = heading ? heading[1]!.trim() : from;
  const body = heading ? text.slice(heading.index + heading[0].length) : text;
  const fields = { title, ...(sidebar && { sidebar }), editUrl: `${REPOSITORY.replace("/blob/", "/edit/")}${from}` };
  const front = Object.entries(fields)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join("\n");
  return `---\n${front}\n---\n\n${draft ? DRAFT : ""}${rewrite(body, from)}`;
}

for (const folder of ["spec", "rfcs", "examples", "tools"]) rmSync(join(DOCS, folder), { recursive: true, force: true });
for (const { from, to, sidebar, draft } of pages) {
  mkdirSync(dirname(join(DOCS, to)), { recursive: true });
  writeFileSync(join(DOCS, to), page(from, sidebar, draft));
}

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

const bundle = join(ROOT, "tools/pmp/dist");
if (!existsSync(join(bundle, "app/index.html"))) {
  throw new Error(`No visualizer build in ${relative(process.cwd(), bundle)}. In tools/, run: pnpm --filter @product-map-protocol/pmp build`);
}
rmSync(join(import.meta.dirname, "../public/demo"), { recursive: true, force: true });
cpSync(join(bundle, "app"), join(import.meta.dirname, "../public/demo"), { recursive: true });

interface Listed {
  tools: { name: string; description: string; annotations?: { readOnlyHint?: boolean } }[];
  prompts: { name: string; description: string }[];
}

async function listMcp(): Promise<Listed> {
  const server = spawn(process.execPath, [join(bundle, "pmp.js"), "mcp"], { stdio: ["pipe", "pipe", "inherit"] });
  const lines = createInterface({ input: server.stdout });
  const send = (message: object) => server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  const ask = (id: number, method: string, params = {}) =>
    new Promise<any>((resolve) => {
      lines.on("line", (line) => {
        const message = JSON.parse(line);
        if (message.id === id) resolve(message.result);
      });
      send({ id, method, params });
    });
  await ask(1, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "site", version: "0" } });
  send({ method: "notifications/initialized" });
  const { tools } = await ask(2, "tools/list");
  const { prompts } = await ask(3, "prompts/list");
  server.kill();
  return { tools, prompts };
}

const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\n/g, " ");
const { tools, prompts } = await listMcp();
const generated = join(import.meta.dirname, "../src/generated");
mkdirSync(generated, { recursive: true });
writeFileSync(
  join(generated, "mcp-tools.md"),
  ["| Tool | What it does | Writes files |", "|---|---|---|", ...tools.map((tool) => `| \`${tool.name}\` | ${cell(tool.description)} | ${tool.annotations?.readOnlyHint ? "No" : "Yes"} |`), ""].join("\n"),
);
writeFileSync(
  join(generated, "skills.md"),
  ["| Skill | What it is for |", "|---|---|", ...prompts.map((prompt) => `| \`${prompt.name}\` | ${cell(prompt.description)} |`), ""].join("\n"),
);

console.log(`Synced ${pages.length + 1} pages, the demo, ${tools.length} tools and ${prompts.length} skills.`);
