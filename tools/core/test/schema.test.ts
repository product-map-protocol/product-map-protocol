import { readdir, readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { load, memorySource } from "../src/index.ts";

const dir = new URL("../../../conformance/v0.1/schema/", import.meta.url).pathname;

async function findings(folder: string, name: string) {
  const text = await readFile(`${dir}${folder}/${name}`, "utf8");
  return (await load(memorySource({ [name]: text }))).findings.filter((finding) => finding.code !== "root-spec");
}

test("the valid fixtures load together without findings", async () => {
  const names = await readdir(`${dir}valid`);
  const files = Object.fromEntries(
    await Promise.all(names.map(async (name) => [name, await readFile(`${dir}valid/${name}`, "utf8")] as const)),
  );
  expect((await load(memorySource(files))).findings).toEqual([]);
});

test.each(await readdir(`${dir}invalid`))("%s is rejected for the reason it names", async (name) => {
  const expected = (await readFile(`${dir}invalid/${name}`, "utf8")).split("\n")[0]!.replace("# expect: ", "");
  const messages = (await findings("invalid", name)).map((finding) => finding.message);
  expect(
    messages.some((message) => message.includes(expected)),
    messages.join("\n"),
  ).toBe(true);
});
