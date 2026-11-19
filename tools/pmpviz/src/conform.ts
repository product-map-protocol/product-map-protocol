import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { parse } from "yaml";

export interface Check {
  name: string;
  ok: boolean;
  detail?: string;
}

// Built, the suite is copied beside pmpviz.js; from source it's read from the repository.
const SUITE = [join(import.meta.dirname, "conformance"), join(import.meta.dirname, "../../../conformance/v0.1")].find(
  existsSync,
)!;
const EXAMPLES = [join(import.meta.dirname, "examples"), join(import.meta.dirname, "../../../examples")].find(
  existsSync,
)!;

type Entry = Record<string, string>;
const NOT_A_KIND = new Set(["from", "within", "state", "code", "level"]);

function link(entry: Entry) {
  const [kind, to] = Object.entries(entry).find(([key]) => !NOT_A_KIND.has(key))!;
  return { from: entry.from, kind, to, ...(entry.within && { within: entry.within }) };
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).sort().join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value).sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([key, inner]) => `${JSON.stringify(key)}:${canonical(inner)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

const folders = (path: string) =>
  readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

const yaml = (path: string) => parse(readFileSync(path, "utf8"));

export async function conform(client: Client): Promise<Check[]> {
  const checks: Check[] = [];

  const ask = async (tool: string, args: Record<string, unknown>): Promise<unknown> => {
    const result = await client.callTool({ name: tool, arguments: args });
    const text = (result.content as { type: string; text?: string }[])[0]?.text ?? "";
    if (result.isError) throw new Error(text || `${tool} returned an error`);
    return JSON.parse(text);
  };

  const check = async (name: string, answer: () => Promise<unknown>, want: (got: unknown) => boolean | unknown) => {
    try {
      const got = await answer();
      const verdict = want(got);
      const ok = typeof verdict === "boolean" ? verdict : canonical(got) === canonical(verdict);
      checks.push(ok ? { name, ok } : { name, ok, detail: JSON.stringify(got) });
    } catch (error) {
      checks.push({ name, ok: false, detail: error instanceof Error ? error.message : String(error) });
    }
  };

  const findings = (got: unknown) => (got as Entry[]).map(({ code, level }) => ({ code, level }));

  await check(
    "schema: valid files pass the schemas",
    () => ask("validate", { folder: join(SUITE, "schema/valid") }),
    (got) => !findings(got).some(({ code }) => code === "schema"),
  );
  for (const file of readdirSync(join(SUITE, "schema/invalid")).sort()) {
    const alone = mkdtempSync(join(tmpdir(), "pmpviz-conform-"));
    cpSync(join(SUITE, "schema/invalid", file), join(alone, file));
    await check(
      `schema: ${file} is rejected`,
      () => ask("validate", { folder: alone }),
      (got) => findings(got).some(({ code, level }) => code === "schema" && level === "error"),
    );
    rmSync(alone, { recursive: true, force: true });
  }

  for (const name of folders(join(SUITE, "findings"))) {
    const folder = join(SUITE, "findings", name);
    const want = yaml(join(folder, "expected.yaml")).findings;
    await check(
      `findings: ${name}`,
      async () => findings(await ask("validate", { folder })),
      () => want,
    );
  }

  for (const name of folders(join(SUITE, "states"))) {
    const folder = join(SUITE, "states", name);
    const expected = yaml(join(folder, "expected.yaml"));
    const asOf = new Date(expected["as-of"]).toISOString();
    for (const want of expected.answers as { revision?: string; states: Entry }[]) {
      await check(
        `states: ${name}${want.revision ? ` at ${want.revision}` : ""}`,
        async () => {
          const inputs = {
            folder,
            build: expected.build,
            "as-of": asOf,
            ...(want.revision && { revision: want.revision }),
          };
          return ((await ask("states", inputs)) as { targets: Entry }).targets;
        },
        () => want.states,
      );
    }
  }

  for (const product of folders(EXAMPLES)) {
    const folder = join(EXAMPLES, product);
    const expected = yaml(join(folder, "expected.yaml"));
    const asOf = new Date(expected["as-of"]).toISOString();
    await check(
      `${product}: validate`,
      () => ask("validate", { folder }),
      () => [],
    );
    for (const [build, want] of Object.entries(
      expected.builds as Record<string, { states: Entry; links: Entry[]; flags: Entry[] }>,
    )) {
      await check(
        `${product}, build ${build}: states`,
        () => ask("states", { folder, build, "as-of": asOf }),
        () => ({ targets: want.states, links: want.links.map((entry) => ({ ...link(entry), state: entry.state })) }),
      );
      await check(
        `${product}, build ${build}: flags`,
        async () =>
          ((await ask("flags", { folder, build, "as-of": asOf })) as (Entry & { link?: Entry })[]).map(
            ({ code, level, link }) => ({ code, level, ...link }),
          ),
        () => want.flags.map((entry) => ({ code: entry.code, level: entry.level, ...link(entry) })),
      );
    }
  }
  return checks;
}
