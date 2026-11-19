import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { expect, test } from "vitest";
import { z } from "zod";
import { conform } from "../src/conform.ts";
import { createServer } from "../src/mcp.ts";

async function connect(server: { connect: McpServer["connect"] }) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: "conform", version: "0" });
  await client.connect(clientSide);
  return client;
}

test("pipviz's own server passes every check in the suite", async () => {
  const checks = await conform(await connect(createServer()));
  expect(checks.filter((check) => !check.ok)).toEqual([]);
  const names = checks.map((check) => check.name);
  expect(names).toContain("schema: valid files pass the schemas");
  expect(names).toContain("schema: uppercase-id.spec.yaml is rejected");
  expect(names).toContain("findings: dangling-link");
  expect(names).toContain("wordpress, build 7-1-4: states");
  expect(names).toContain("timed-tickets: validate");
});

test("a server that finds nothing fails every check that expects something", async () => {
  const empty = new McpServer({ name: "empty", version: "0" });
  for (const name of ["validate", "states", "flags"]) {
    empty.registerTool(name, { inputSchema: { folder: z.string() } }, async () => ({
      content: [{ type: "text", text: name === "states" ? '{"targets":{},"links":[]}' : "[]" }],
    }));
  }
  const checks = await conform(await connect(empty));
  const failed = (name: string) => checks.find((check) => check.name === name)?.ok === false;
  expect(failed("schema: uppercase-id.spec.yaml is rejected")).toBe(true);
  expect(failed("findings: dangling-link")).toBe(true);
  expect(failed("wordpress, build 7-1-4: states")).toBe(true);
  expect(failed("findings: none")).toBe(false);
});
