import { readdirSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { expect, test } from "vitest";
import { createServer } from "../src/mcp.ts";
import { readSkills } from "../src/skills.ts";

const FOLDER = new URL("../../../agents/skills/", import.meta.url).pathname;

const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
await createServer().connect(serverSide);
const client = new Client({ name: "test", version: "0" });
await client.connect(clientSide);

test("every skill folder is read, with a name, a description and a body", () => {
  const skills = readSkills();
  expect(skills.map((skill) => skill.name).sort()).toEqual(readdirSync(FOLDER).sort());
  for (const skill of skills) {
    expect(skill.description.length).toBeGreaterThan(0);
    expect(skill.description.length).toBeLessThanOrEqual(1024);
    expect(skill.body).toMatch(/^# /);
  }
});

test("each skill is an MCP prompt of the same name", async () => {
  const { prompts } = await client.listPrompts();
  expect(prompts.map((prompt) => prompt.name).sort()).toEqual(
    readSkills()
      .map((skill) => skill.name)
      .sort(),
  );
});

test("a prompt carries the skill, then what the person said", async () => {
  const { messages } = await client.getPrompt({ name: "change", arguments: { change: "Posts go out on time." } });
  const text = (messages[0]!.content as { text: string }).text;
  expect(text).toMatch(/^# Change the product/);
  expect(text.endsWith("The person said: Posts go out on time.")).toBe(true);
});

test("every tool a skill names exists", async () => {
  const { tools } = await client.listTools();
  const names = new Set(tools.map((tool) => tool.name));
  for (const skill of readSkills()) {
    for (const [, name] of skill.body.matchAll(/`([a-z]+-draft)`/g)) {
      expect(names, `${skill.name} names ${name}`).toContain(name);
    }
  }
});
