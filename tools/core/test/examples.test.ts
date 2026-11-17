import { readFile } from "node:fs/promises";
import { describe, expect, test } from "vitest";
import { parse } from "yaml";
import { flags, lint, load, states } from "../src/index.ts";
import { directorySource } from "../src/node.ts";

const EXAMPLE = new URL("../../../examples/timed-tickets/", import.meta.url).pathname;
const CORE_KEYS = new Set(["from", "state", "code", "level"]);

const expected = parse(await readFile(`${EXAMPLE}expected.yaml`, "utf8"));
const asOf = Date.parse(expected["as-of"]);
const snapshot = await load(directorySource(EXAMPLE));

function linkOf(entry: Record<string, string>) {
  const [kind, to] = Object.entries(entry).find(([key]) => !CORE_KEYS.has(key))!;
  return { from: entry.from, kind, to };
}

test("the example loads without findings", () => {
  expect(snapshot.findings).toEqual([]);
  expect(lint(snapshot)).toEqual([]);
});

describe.each(Object.keys(expected.builds))("build %s", (build) => {
  const want = expected.builds[build];
  const got = states(snapshot, build, asOf);

  test("states", () => {
    expect(Object.fromEntries(got.targets)).toEqual(want.states);
  });

  test("link states", () => {
    const gotLinks = got.links.map(({ link, state }) => ({ from: link.from, kind: link.kind, to: link.to, state }));
    const wantLinks = want.links.map((entry: Record<string, string>) => ({ ...linkOf(entry), state: entry.state }));
    expect(gotLinks).toEqual(wantLinks);
  });

  test("flags", () => {
    const gotFlags = flags(snapshot, build, asOf).map(({ code, level, link }) => ({ code, level, ...link }));
    const wantFlags = want.flags.map((entry: Record<string, string>) => ({
      code: entry.code,
      level: entry.level,
      ...linkOf(entry),
    }));
    expect(gotFlags).toEqual(wantFlags);
  });
});
