import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { run } from "../src/main.ts";

const EXAMPLE = new URL("../../../examples/timed-tickets/", import.meta.url).pathname;
const AS_OF = ["--as-of", "2026-11-17T12:00:00Z"];

async function cli(...argv: string[]) {
  const lines: string[] = [];
  const code = await run(argv, (text) => lines.push(text));
  return { code, out: lines.join("\n") };
}

test("validate passes the example", async () => {
  expect(await cli("validate", EXAMPLE)).toEqual({ code: 0, out: "No findings." });
});

test("validate fails a folder with errors", async () => {
  const folder = await mkdtemp(join(tmpdir(), "cli-"));
  await writeFile(join(folder, "product.spec.yaml"), 'spec: "0.1"\nproduct: {id: shop, name: Shop}\nversion: "1"\n');
  const { code, out } = await cli("validate", folder);
  expect(code).toBe(1);
  expect(out).toContain("error schema product.spec.yaml: (root): must have required property 'settled-within'");
});

test("states and flags read one build", async () => {
  const states = JSON.parse((await cli("states", EXAMPLE, "--build", "legacy-web", ...AS_OF)).out);
  expect(states.targets["notifications/cancellation-email"]).toBe("bug");
  const flags = JSON.parse((await cli("flags", EXAMPLE, "--build", "rewrite", ...AS_OF)).out);
  expect(flags.map((flag: { code: string }) => flag.code)).toEqual(["unrecorded-link"]);
});

test("describe, search and downstream answer questions about subjects", async () => {
  expect(JSON.parse((await cli("describe", EXAMPLE, "bookings/cancel", ...AS_OF)).out).parent).toBe("bookings");
  expect(JSON.parse((await cli("search", EXAMPLE, "waitlist", "email")).out)[0].id).toBe(
    "notifications/waitlist-email",
  );
  const reached = JSON.parse((await cli("downstream", EXAMPLE, "bookings/cancel")).out);
  expect(reached.map((reach: { to: string; depth: number }) => `${reach.depth} ${reach.to}`)).toContain(
    "3 notifications/waitlist-email",
  );
});

test("comparing a folder with itself raises nothing", async () => {
  expect(JSON.parse((await cli("compare", EXAMPLE, EXAMPLE, "--build", "legacy-web")).out)).toEqual([]);
});

test("missing arguments print usage", async () => {
  expect((await cli()).code).toBe(2);
});
