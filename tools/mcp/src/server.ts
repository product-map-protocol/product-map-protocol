import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  compareSnapshots,
  describe,
  downstream,
  flags,
  lint,
  linkGraph,
  load,
  search,
  states,
  type Snapshot,
} from "core";
import { directorySource } from "core/node";
import { z } from "zod";

const folder = z.string().describe("Path to the product's folder: the one holding product.spec.yaml");
const build = z.string().describe("The build to read claims and observations from");
const subject = z.string().describe("A subject or invariant ID, such as checkout/pay");
const asOf = z.string().optional().describe("RFC 3339 timestamp states are worked out for. Defaults to now");

const READ_ONLY = { readOnlyHint: true, openWorldHint: false };

const reply = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });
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
    async (args) => {
      const snapshot = await open(args.folder);
      return reply([...snapshot.findings, ...lint(snapshot)]);
    },
  );

  server.registerTool(
    "search",
    {
      description:
        "Find subjects whose ID, intent or claims contain every word. Use it to find where in the product something lives.",
      inputSchema: { folder, query: z.string().describe("Words to look for") },
      annotations: READ_ONLY,
    },
    async (args) => reply(search(await open(args.folder), args.query)),
  );

  server.registerTool(
    "describe",
    {
      description:
        "One subject: its parent and children, intent, each build's claim, links in and out, and its state in every build.",
      inputSchema: { folder, subject, build: build.optional(), asOf },
      annotations: READ_ONLY,
    },
    async (args) => {
      const view = describe(await open(args.folder), args.subject, moment(args.asOf), args.build);
      return view ? reply(view) : { content: [{ type: "text", text: `No subject ${args.subject}.` }], isError: true };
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
    async (args) => {
      const snapshot = await open(args.folder);
      const graph = linkGraph(snapshot.spec, args.build ? snapshot.builds.get(args.build) : undefined);
      return reply(downstream(graph, args.subject).map(({ link, depth, path }) => ({ ...link, depth, path })));
    },
  );

  server.registerTool(
    "states",
    {
      description:
        "The state of every subject, examples row, invariant and link in one build: settled, unverified, improvement, stale-claim, bug, mismatch, wanted-not-built or unconstrained.",
      inputSchema: { folder, build, asOf },
      annotations: READ_ONLY,
    },
    async (args) => {
      const result = states(await open(args.folder), args.build, moment(args.asOf));
      return reply({
        targets: Object.fromEntries(result.targets),
        links: result.links.map(({ link, state }) => ({ ...link, state })),
      });
    },
  );

  server.registerTool(
    "flags",
    {
      description:
        "Findings a person should look at in one build: link mismatches and links seen that nobody recorded.",
      inputSchema: { folder, build, asOf },
      annotations: READ_ONLY,
    },
    async (args) => reply(flags(await open(args.folder), args.build, moment(args.asOf))),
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
      if (!before.spec || !after.spec) {
        return { content: [{ type: "text", text: "Both folders need a root spec file." }], isError: true };
      }
      return reply(compareSnapshots(before, after, args.build));
    },
  );

  return server;
}
