import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { load, queries, type Snapshot } from "core";
import { directorySource } from "core/node";
import { z } from "zod";
import { requirements } from "../app/requirements.ts";
import { readDraft } from "./draft-file.ts";

const folder = z.string().describe("Path to the product's folder: the one holding product.spec.yaml");
const build = z.string().describe("The build to read claims and observations from");
const subject = z.string().describe("A subject or invariant ID, such as checkout/pay");
const asOf = z.string().optional().describe("RFC 3339 timestamp states are worked out for. Defaults to now");

const READ_ONLY = { readOnlyHint: true, openWorldHint: false };

const reply = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });
const failure = (text: string) => ({ content: [{ type: "text" as const, text }], isError: true });
const moment = (value: string | undefined) => (value ? Date.parse(value) : Date.now());
const open = (path: string): Promise<Snapshot> => load(directorySource(path));

export function createServer(): McpServer {
  const server = new McpServer({ name: "product-definition", version: "0.1.0" });

  server.registerTool(
    "validate",
    {
      description: "Schema errors and lints for a product's files. An empty list means the files are valid.",
      inputSchema: { folder },
      annotations: READ_ONLY,
    },
    async (args) => reply(queries.validate(await open(args.folder))),
  );

  server.registerTool(
    "search",
    {
      description:
        "Find subjects whose ID, intent or claims contain every word. Use it to find where in the product something lives.",
      inputSchema: { folder, query: z.string().describe("Words to look for") },
      annotations: READ_ONLY,
    },
    async (args) => reply(queries.search(await open(args.folder), args.query)),
  );

  server.registerTool(
    "describe",
    {
      description:
        "One subject: its parent and children, intent, each build's claim, links in and out, and its state in every build.",
      inputSchema: { folder, subject, build: build.optional(), "as-of": asOf },
      annotations: READ_ONLY,
    },
    async (args) => {
      const view = queries.describe(await open(args.folder), args.subject, {
        build: args.build,
        asOf: moment(args["as-of"]),
      });
      return view ? reply(view) : failure(`No subject ${args.subject}.`);
    },
  );

  server.registerTool(
    "downstream",
    {
      description:
        "Everything reachable from a subject by following its links, nearest first, with the path to each. Use it before changing a subject, to see what it affects.",
      inputSchema: { folder, subject, build: build.optional() },
      annotations: READ_ONLY,
    },
    async (args) => reply(queries.downstream(await open(args.folder), args.subject, { build: args.build })),
  );

  server.registerTool(
    "states",
    {
      description:
        "The state of every subject, examples row, invariant and link in one build: settled, unverified, improvement, stale-claim, bug, mismatch, wanted-not-built or unconstrained.",
      inputSchema: { folder, build, "as-of": asOf },
      annotations: READ_ONLY,
    },
    async (args) => reply(queries.states(await open(args.folder), args.build, moment(args["as-of"]))),
  );

  server.registerTool(
    "flags",
    {
      description:
        "Findings a person should look at in one build: link mismatches and links seen that nobody recorded.",
      inputSchema: { folder, build, "as-of": asOf },
      annotations: READ_ONLY,
    },
    async (args) => reply(queries.flags(await open(args.folder), args.build, moment(args["as-of"]))),
  );

  server.registerTool(
    "compare",
    {
      description:
        "Flags across a change: effects downstream of new or changed subjects that they don't link to, and removed links. Compare a product folder before and after an edit.",
      inputSchema: {
        before: folder.describe("The product's folder before the change"),
        after: folder.describe("The product's folder after the change"),
        build: build.optional().describe("Also compare this build's claims set"),
      },
      annotations: READ_ONLY,
    },
    async (args) => {
      const [before, after] = await Promise.all([open(args.before), open(args.after)]);
      if (!before.spec || !after.spec) return failure("Both folders need a root spec file.");
      return reply(queries.compare(before, after, args.build));
    },
  );

  server.registerTool(
    "requirements",
    {
      description:
        "A draft as a requirements document: what to build, conditions and time bounds, what it must not affect, what's still undecided, and acceptance checks, each with a stable ID. Build to it; never write or confirm intents.",
      inputSchema: {
        folder,
        draft: z.string().describe("The draft's name, as in drafts/<name>.draft.yaml"),
        build: build.optional(),
      },
      annotations: READ_ONLY,
    },
    async (args) => {
      const snapshot = await open(args.folder);
      try {
        const draft = readDraft(args.folder, args.draft);
        const builds = [...snapshot.builds.keys()];
        return {
          content: [
            {
              type: "text" as const,
              text: requirements(snapshot, draft, args.build ?? (builds.length === 1 ? builds[0] : undefined)),
            },
          ],
        };
      } catch (error) {
        return failure(error instanceof Error ? error.message : String(error));
      }
    },
  );

  return server;
}
