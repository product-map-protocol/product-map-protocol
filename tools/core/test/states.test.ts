import { readdir, readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { load, queries } from "../src/index.ts";
import { directorySource } from "../src/node.ts";

const CASES = new URL("../../../conformance/v0.1/states/", import.meta.url).pathname;

test.each(await readdir(CASES))("%s", async (name) => {
  const expected = parse(await readFile(`${CASES}${name}/expected.yaml`, "utf8"));
  const snapshot = await load(directorySource(`${CASES}${name}`));
  const asOf = Date.parse(expected["as-of"]);
  for (const { revision, states } of expected.answers) {
    expect(queries.states(snapshot, expected.build, asOf, revision).targets).toEqual(states);
  }
});

test("describe says which revision a claim and a state come from", async () => {
  const snapshot = await load(directorySource(`${CASES}revision`));
  const view = queries.describe(snapshot, "search", { build: "web", asOf: Date.parse("2026-11-18T12:00:00Z") });
  expect(view?.claims[0]?.revision).toBe("a1f3e09");
  expect(view?.states).toEqual([{ build: "web", target: "search", state: "settled", revision: "a1f3e09" }]);
});
