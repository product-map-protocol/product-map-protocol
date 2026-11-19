import { readdir, readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { load, queries } from "../src/index.ts";
import { directorySource } from "../src/node.ts";

const CASES = new URL("../../../conformance/v0.1/findings/", import.meta.url).pathname;

test.each(await readdir(CASES))("%s", async (name) => {
  const expected = parse(await readFile(`${CASES}${name}/expected.yaml`, "utf8"));
  const found = queries.validate(await load(directorySource(`${CASES}${name}`)));
  expect(found.map(({ code, level }) => ({ code, level }))).toEqual(expected.findings);
});
