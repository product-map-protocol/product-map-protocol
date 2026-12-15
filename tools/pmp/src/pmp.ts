import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import pkg from "../package.json" with { type: "json" };
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { load, queries, type FindingAnswer, type Snapshot } from "core";
import { directorySource } from "core/node";
import { requirements } from "../app/requirements.ts";
import { conform } from "./conform.ts";
import { readDraft, UsageError } from "./draft-file.ts";
import { createServer as createMcpServer } from "./mcp.ts";
import { serve } from "./serve.ts";

export const USAGE = `Usage: pmp <command> [arguments] [--product <folder>]

Looking at a product:
  view                      Open the product in the visualizer. It reloads as the files change.
  check                     Schema errors and lints. Exits 1 on any error.
  diff [base]               What a change to the product misses, against a git ref (default origin/master).
  requirements <draft>      A draft as a requirements document, for people and for agents to build from.

Asking about a product (JSON answers, RFC 0007):
  states                    The state of every subject, row, invariant and link in --build.
  flags                     Link mismatches and unrecorded links in --build.
  describe <subject>        A subject's intent, claims, links and states.
  search <words...>         Subjects whose ID or statements contain every word.
  downstream <subject>      Everything reachable from a subject, nearest first.
  compare <before folder>   What changed between another copy of the product and this one.
  mcp                       Answer the same questions over MCP, on stdio.

Checking another implementation:
  conform -- <command...>   Run the conformance suite against the MCP server <command> starts.

Options:
  --product <folder>   The folder holding product.spec.yaml. Defaults to ./product.
  --build <id>         The build to read claims and observations from. Defaults to the only one, if there's one.
  --as-of <time>       An RFC 3339 timestamp. Defaults to now.
  --revision <rev>     For states, flags and describe: count only what was observed at this revision of the build.
  --port <number>      For view. Defaults to 4747.
  --code <folder>      For view: the product's code, to show what no claim describes yet.
  --embeds             For view: let the page ask Figma, Miro, Loom and similar tools to show a linked design.
                       Off by default: with it off, the page makes no requests beyond this computer.
  --json               For check: print findings as JSON.
  --help               Print this.`;

export { UsageError };

function parse(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        product: { type: "string", default: "product" },
        build: { type: "string" },
        "as-of": { type: "string" },
        revision: { type: "string" },
        port: { type: "string", default: "4747" },
        code: { type: "string" },
        embeds: { type: "boolean" },
        json: { type: "boolean" },
        help: { type: "boolean" },
      },
    });
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
}

export async function run(argv: string[], print: (text: string) => void): Promise<number> {
  const { positionals, values } = parse(argv);
  if (values.help) {
    print(USAGE);
    return 0;
  }
  const [command, ...rest] = positionals;
  if (!command) {
    print(USAGE);
    return 2;
  }
  if (command === "mcp") {
    await createMcpServer().connect(new StdioServerTransport());
    return -1;
  }
  if (command === "conform") {
    const [server, ...args] = rest;
    if (!server)
      throw new UsageError(
        "Name the command that starts the server, for example: pmp conform -- npx -y @product-map-protocol/pmp mcp",
      );
    const client = new Client({ name: "pmp-conform", version: pkg.version });
    await client.connect(new StdioClientTransport({ command: server, args, stderr: "inherit" }));
    const checks = await conform(client);
    await client.close();
    for (const { name, ok, detail } of checks) {
      print(
        `${ok ? "ok" : "not ok"} ${name}${detail ? `\n  got ${detail.length > 400 ? `${detail.slice(0, 400)}…` : detail}` : ""}`,
      );
    }
    const failed = checks.filter((check) => !check.ok).length;
    print(failed ? `${failed} of ${checks.length} checks failed.` : `All ${checks.length} checks passed.`);
    return failed ? 1 : 0;
  }

  const folder = resolve(values.product);
  if (!existsSync(join(folder, "product.spec.yaml"))) throw new UsageError(`No product.spec.yaml in ${folder}.`);
  const asOf = values["as-of"] ? Date.parse(values["as-of"]) : Date.now();
  const snapshot = await load(directorySource(folder));
  const json = (value: unknown) => print(JSON.stringify(value, null, 2));
  const build = values.build ?? onlyBuild(snapshot);
  const needBuild = () => {
    if (!build) throw new UsageError(`${command} needs --build.`);
    return build;
  };
  const revision = values.revision;
  if (revision && !build) throw new UsageError("--revision needs --build: a revision belongs to one build.");

  switch (command) {
    case "view": {
      const code = values.code ? { folder: resolve(values.code), base: process.cwd() } : undefined;
      const server = await serve(appFolder(), folder, Number(values.port), code, values.embeds);
      const address = server.address();
      print(
        `Showing ${folder} at http://localhost:${typeof address === "object" && address ? address.port : values.port}/`,
      );
      return -1;
    }
    case "check": {
      const findings = queries.validate(snapshot);
      if (values.json) json(findings);
      else print(findings.map(format).join("\n") || "No findings.");
      return findings.some((finding) => finding.level === "error") ? 1 : 0;
    }
    case "diff": {
      const base = rest[0] ?? "origin/master";
      if (spawnSync("git", ["rev-parse", "--verify", "--quiet", `${base}^{commit}`], { cwd: folder }).status !== 0) {
        throw new UsageError(`${base} isn't a git ref here. Name one, for example: pmp diff origin/main`);
      }
      const before = await snapshotAt(folder, base);
      if (!before) {
        print(`${base} has no copy of this product yet, so there's nothing to compare against.`);
        return 0;
      }
      const findings = queries.compare(before, snapshot, build);
      print(
        findings.length === 0
          ? `Nothing missed against ${base}.`
          : [`Against ${base}:`, ...findings.map(format)].join("\n"),
      );
      return 0;
    }
    case "requirements": {
      print(requirements(snapshot, readDraft(folder, rest[0]), build));
      return 0;
    }
    case "states":
      json(queries.states(snapshot, needBuild(), asOf, revision));
      return 0;
    case "flags":
      json(queries.flags(snapshot, needBuild(), asOf, revision));
      return 0;
    case "describe": {
      const view = queries.describe(snapshot, subject(rest), { build, asOf, revision });
      if (!view) throw new UsageError(`No subject ${rest[0]}.`);
      json(view);
      return 0;
    }
    case "search":
      json(queries.search(snapshot, rest.join(" ")));
      return 0;
    case "downstream":
      json(queries.downstream(snapshot, subject(rest), { build }));
      return 0;
    case "compare":
      json(queries.compare(await load(directorySource(resolve(subject(rest)))), snapshot, build));
      return 0;
    default:
      throw new UsageError(`Unknown command ${command}.`);
  }
}

function onlyBuild(snapshot: Snapshot): string | undefined {
  const builds = [...snapshot.builds.keys()];
  return builds.length === 1 ? builds[0] : undefined;
}

function subject(rest: string[]): string {
  if (!rest[0]) throw new UsageError("Name a subject.");
  return rest[0];
}

function format(finding: FindingAnswer): string {
  const link = finding.link ? ` (${finding.link.from} ${finding.link.kind} ${finding.link.to})` : "";
  const where = [finding.file, finding.subject].filter(Boolean).join(" ");
  return `${finding.level} ${finding.code}${where ? ` ${where}` : ""}${link}: ${finding.message}`;
}

function appFolder(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  for (const candidate of [join(here, "app"), join(here, "..", "dist", "app")]) {
    if (existsSync(join(candidate, "index.html"))) return candidate;
  }
  throw new UsageError("The visualizer app isn't built. Run `pnpm build` in the package first.");
}

async function snapshotAt(folder: string, base: string): Promise<Snapshot | undefined> {
  const archive = spawnSync("git", ["archive", "--format=tar", base, "."], {
    cwd: folder,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (archive.status !== 0) return undefined;
  const before = mkdtempSync(join(tmpdir(), "pmp-"));
  try {
    execFileSync("tar", ["-x", "-C", before], { input: archive.stdout });
    return await load(directorySource(before));
  } finally {
    rmSync(before, { recursive: true, force: true });
  }
}
