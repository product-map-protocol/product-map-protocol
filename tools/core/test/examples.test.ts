import { readdir, readFile } from "node:fs/promises";
import { describe, expect, test } from "vitest";
import { parse } from "yaml";
import { load, queries } from "../src/index.ts";
import { directorySource } from "../src/node.ts";

const EXAMPLES = new URL("../../../examples/", import.meta.url).pathname;
const NOT_A_KIND = new Set(["from", "within", "state", "code", "level"]);

function asLink(entry: Record<string, string>) {
  const [kind, to] = Object.entries(entry).find(([key]) => !NOT_A_KIND.has(key))!;
  return { from: entry.from, kind, to, ...(entry.within && { within: entry.within }) };
}

const products = (await readdir(EXAMPLES, { withFileTypes: true })).filter((entry) => entry.isDirectory());

describe.each(products.map((entry) => entry.name))("%s conforms to its expected.yaml", async (product) => {
  const folder = `${EXAMPLES}${product}/`;
  const expected = parse(await readFile(`${folder}expected.yaml`, "utf8"));
  const asOf = Date.parse(expected["as-of"]);
  const snapshot = await load(directorySource(folder));

  test("it validates", () => {
    expect(queries.validate(snapshot)).toEqual([]);
  });

  describe.each(Object.keys(expected.builds))("build %s", (build) => {
    const want = expected.builds[build];

    test("states", () => {
      expect(queries.states(snapshot, build, asOf)).toEqual({
        targets: want.states,
        links: want.links.map((entry: Record<string, string>) => ({ ...asLink(entry), state: entry.state })),
      });
    });

    test("flags", () => {
      const got = queries.flags(snapshot, build, asOf).map(({ code, level, link }) => ({ code, level, ...link }));
      expect(got).toEqual(
        want.flags.map((entry: Record<string, string>) => ({ code: entry.code, level: entry.level, ...asLink(entry) })),
      );
    });
  });
});

test("answers use the standard's kebab-case keys", async () => {
  const snapshot = await load(directorySource(`${EXAMPLES}timed-tickets/`));
  const view = queries.describe(snapshot, "bookings/cancel", { build: "legacy-web" })!;
  expect(Object.keys(view)).toEqual(expect.arrayContaining(["side-effects", "references", "links-out", "links-in"]));
  expect(view.claims[0]).toMatchObject({ build: "legacy-web", "same-as-intent": true, "links-claimed": true });
  expect(JSON.stringify(view)).not.toMatch(/"[a-z]+[A-Z]/);
});
