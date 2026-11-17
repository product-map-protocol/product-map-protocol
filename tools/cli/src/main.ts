import { parseArgs } from "node:util";
import {
  compareClaims,
  compareSpecs,
  describe,
  downstream,
  flags,
  lint,
  linkGraph,
  load,
  search,
  states,
  type Finding,
  type Snapshot,
} from "core";
import { directorySource } from "core/node";

const USAGE = `Usage: node tools/cli/src/main.ts <command> <product folder> [options]

Commands:
  validate <folder>                 Schema errors and lints. Exits 1 on any error.
  states <folder> --build <id>      The state of every subject, row, invariant and link.
  flags <folder> --build <id>       Link mismatches and unrecorded links.
  describe <folder> <subject>       A subject's intent, claims, links and states.
  search <folder> <words...>        Subjects whose ID or statements contain every word.
  downstream <folder> <subject>     Everything reachable from a subject, nearest first.
  compare <before> <after>          Flags across a change to the spec, and to --build's claims.

Options:
  --build <id>     The build to read claims and observations from.
  --as-of <time>   An RFC 3339 timestamp. Defaults to now.
  --json           For validate: print findings as JSON.`;

export async function run(argv: string[], print: (text: string) => void): Promise<number> {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { build: { type: "string" }, "as-of": { type: "string" }, json: { type: "boolean" } },
  });
  const [command, folder, ...rest] = positionals;
  if (!command || !folder) {
    print(USAGE);
    return 2;
  }
  const asOf = values["as-of"] ? Date.parse(values["as-of"]) : Date.now();
  const snapshot = await load(directorySource(folder));
  const json = (value: unknown) => print(JSON.stringify(value, null, 2));
  const needBuild = () => {
    if (!values.build) throw new UsageError(`${command} needs --build.`);
    return values.build;
  };

  switch (command) {
    case "validate": {
      const findings = [...snapshot.findings, ...lint(snapshot)];
      if (values.json) json(findings);
      else print(findings.map(format).join("\n") || "No findings.");
      return findings.some((finding) => finding.level === "error") ? 1 : 0;
    }
    case "states": {
      const result = states(snapshot, needBuild(), asOf);
      json({
        targets: Object.fromEntries(result.targets),
        links: result.links.map(({ link, state }) => ({ ...link, state })),
      });
      return 0;
    }
    case "flags":
      json(flags(snapshot, needBuild(), asOf));
      return 0;
    case "describe": {
      const view = describe(snapshot, subject(rest), asOf, values.build);
      if (!view) throw new UsageError(`No subject ${rest[0]}.`);
      json(view);
      return 0;
    }
    case "search":
      json(search(snapshot, rest.join(" ")));
      return 0;
    case "downstream": {
      const graph = linkGraph(snapshot.spec, values.build ? snapshot.builds.get(values.build) : undefined);
      json(downstream(graph, subject(rest)).map(({ link, depth, path }) => ({ ...link, depth, path })));
      return 0;
    }
    case "compare":
      json(await compare(snapshot, subject(rest), values.build));
      return 0;
    default:
      throw new UsageError(`Unknown command ${command}.`);
  }
}

class UsageError extends Error {}

function subject(rest: string[]): string {
  if (!rest[0]) throw new UsageError("Name a subject.");
  return rest[0];
}

async function compare(before: Snapshot, afterFolder: string, build: string | undefined): Promise<Finding[]> {
  const after = await load(directorySource(afterFolder));
  if (!before.spec || !after.spec) throw new UsageError("Both folders need a root spec file.");
  const findings = compareSpecs(before.spec, after.spec);
  const claims = build ? after.builds.get(build)?.claims : undefined;
  if (build && claims) findings.push(...compareClaims(after.spec, before.builds.get(build)?.claims, claims));
  return findings;
}

function format(finding: Finding): string {
  const where = [finding.file, finding.subject].filter(Boolean).join(" ");
  return `${finding.level} ${finding.code}${where ? ` ${where}` : ""}: ${finding.message}`;
}

if (import.meta.main) {
  run(process.argv.slice(2), console.log).then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(error instanceof UsageError ? `${error.message}\n\n${USAGE}` : error);
      process.exit(2);
    },
  );
}
