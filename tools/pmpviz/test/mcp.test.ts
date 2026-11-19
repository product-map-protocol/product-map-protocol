import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { expect, test } from "vitest";
import { createServer } from "../src/mcp.ts";

const folder = new URL("../../../examples/timed-tickets/", import.meta.url).pathname;
const asOf = "2026-11-17T12:00:00Z";
const WORDPRESS = new URL("../../../examples/wordpress/", import.meta.url).pathname;
const DRAFT = "run-scheduled-work-on-time";

function copy(): string {
  const product = join(mkdtempSync(join(tmpdir(), "pmpviz-mcp-")), "product");
  cpSync(WORDPRESS, product, { recursive: true });
  return product;
}

const contents = (product: string) =>
  Object.fromEntries(
    readdirSync(product, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => [join(entry.parentPath, entry.name), readFileSync(join(entry.parentPath, entry.name), "utf8")]),
  );

const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
await createServer().connect(serverSide);
const client = new Client({ name: "test", version: "0" });
await client.connect(clientSide);

async function call(name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  const [first] = result.content as { text: string }[];
  return { isError: result.isError ?? false, text: first!.text };
}

test("every tool is listed, and only confirm-draft writes", async () => {
  const { tools } = await client.listTools();
  expect(tools.map((tool) => tool.name).sort()).toEqual([
    "compare",
    "confirm-draft",
    "describe",
    "downstream",
    "flags",
    "requirements",
    "review-draft",
    "search",
    "states",
    "validate",
  ]);
  const writers = tools.filter((tool) => !tool.annotations?.readOnlyHint);
  expect(writers.map((tool) => [tool.name, tool.annotations?.destructiveHint])).toEqual([["confirm-draft", true]]);
});

test("an agent can find a subject, see what it affects, and read its state", async () => {
  const [match] = JSON.parse((await call("search", { folder, query: "cancel booking" })).text);
  expect(match.id).toBe("bookings/cancel");

  const reached = JSON.parse((await call("downstream", { folder, subject: match.id })).text);
  expect(reached.map((reach: { to: string }) => reach.to)).toContain("notifications/waitlist-email");

  const view = JSON.parse(
    (await call("describe", { folder, subject: match.id, build: "legacy-web", "as-of": asOf })).text,
  );
  expect(view.states).toContainEqual({ build: "legacy-web", target: "bookings/cancel", state: "settled" });
});

test("validate, states, flags and compare answer as core does", async () => {
  expect(JSON.parse((await call("validate", { folder })).text)).toEqual([]);
  const states = JSON.parse((await call("states", { folder, build: "legacy-web", "as-of": asOf })).text);
  expect(states.targets["checkout/full-slot/feedback"]).toBe("improvement");
  const flags = JSON.parse((await call("flags", { folder, build: "rewrite", "as-of": asOf })).text);
  expect(flags[0].code).toBe("unrecorded-link");
  expect(JSON.parse((await call("compare", { before: folder, after: folder })).text)).toEqual([]);
});

test("an unknown subject is an error, not an empty answer", async () => {
  expect(await call("describe", { folder, subject: "nowhere" })).toEqual({
    isError: true,
    text: "No subject nowhere.",
  });
});

test("review-draft says whether a draft is ready, and what it newly reaches", async () => {
  const review = JSON.parse((await call("review-draft", { folder: WORDPRESS, draft: DRAFT })).text);
  expect(review.ready).toBe(true);
  expect(review.reached.map((each: { id: string }) => each.id)).toContain("posts/pings");
});

test("review-draft reports a draft file that doesn't match its schema", async () => {
  const product = copy();
  const file = join(product, "drafts", `${DRAFT}.draft.yaml`);
  writeFileSync(file, `${readFileSync(file, "utf8")}bogus: 1\n`);
  const review = JSON.parse((await call("review-draft", { folder: product, draft: DRAFT })).text);
  expect(review.ready).toBe(false);
  expect(review.blockers).toContain("The draft file has a problem: (root): unknown key 'bogus'");
});

test("confirm-draft needs a person's instruction", async () => {
  const product = copy();
  const before = contents(product);
  const result = await call("confirm-draft", { folder: product, draft: DRAFT });
  expect(result.isError).toBe(true);
  expect(contents(product)).toEqual(before);
});

test("confirm-draft refuses a draft that isn't ready, and writes nothing", async () => {
  const product = copy();
  const file = join(product, "drafts", `${DRAFT}.draft.yaml`);
  writeFileSync(file, readFileSync(file, "utf8").replace(/not-affected:[\s\S]*$/, ""));
  const before = contents(product);
  const result = await call("confirm-draft", { folder: product, draft: DRAFT, instructed: true });
  expect(result).toMatchObject({ isError: true });
  expect(result.text).toContain("effects further on");
  expect(contents(product)).toEqual(before);
});

test("confirm-draft writes a ready draft into the spec and says what to verify", async () => {
  const product = copy();
  const result = JSON.parse((await call("confirm-draft", { folder: product, draft: DRAFT, instructed: true })).text);
  expect(result.version).toBe("1.1.0");
  expect(result.touched).toContain("site/server-timer");
  expect(result.requirements).toContain("[check: R-site/server-timer]");
  expect(existsSync(join(product, "drafts", `${DRAFT}.draft.yaml`))).toBe(false);
  expect(readFileSync(join(product, "site.spec.yaml"), "utf8")).toContain("id: site/server-timer");
  expect(JSON.parse((await call("validate", { folder: product })).text)).toEqual([]);
});
