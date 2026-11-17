import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { expect, test } from "vitest";
import { createServer } from "../src/mcp.ts";

const folder = new URL("../../../examples/timed-tickets/", import.meta.url).pathname;
const asOf = "2026-11-17T12:00:00Z";

const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
await createServer().connect(serverSide);
const client = new Client({ name: "test", version: "0" });
await client.connect(clientSide);

async function call(name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  const [first] = result.content as { text: string }[];
  return { isError: result.isError ?? false, text: first!.text };
}

test("every tool is listed, read-only", async () => {
  const { tools } = await client.listTools();
  expect(tools.map((tool) => tool.name).sort()).toEqual([
    "compare",
    "describe",
    "downstream",
    "flags",
    "requirements",
    "search",
    "states",
    "validate",
  ]);
  expect(tools.every((tool) => tool.annotations?.readOnlyHint)).toBe(true);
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
