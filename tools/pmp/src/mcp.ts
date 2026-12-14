import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { load, queries, type Snapshot } from "core";
import { directorySource } from "core/node";
import { z } from "zod";
import pkg from "../package.json" with { type: "json" };
import { readFileSync, rmSync } from "node:fs";
import { parseDraft } from "../app/drafts.ts";
import { requirements } from "../app/requirements.ts";
import { reviewDraftFile, touched } from "../app/review.ts";
import { confirm } from "./confirm.ts";
import { draftFile, readDraft } from "./draft-file.ts";
import { readSkills } from "./skills.ts";

const folder = z.string().describe("Path to the product's folder: the one holding product.spec.yaml");
const build = z.string().describe("The build to read claims and observations from");
const subject = z.string().describe("A subject or invariant ID, such as checkout/pay");
const draftName = z.string().describe("The draft's name, as in drafts/<name>.draft.yaml");
const asOf = z.string().optional().describe("RFC 3339 timestamp states are worked out for. Defaults to now");
const revision = z
  .string()
  .optional()
  .describe("A revision of the build, such as a commit hash. Only observations made at it count");

const READ_ONLY = { readOnlyHint: true, openWorldHint: false };

const reply = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });
const failure = (text: string) => ({ content: [{ type: "text" as const, text }], isError: true });
const moment = (value: string | undefined) => (value ? Date.parse(value) : Date.now());
const open = (path: string): Promise<Snapshot> => load(directorySource(path));
const only = (snapshot: Snapshot, build: string | undefined) => {
  const builds = [...snapshot.builds.keys()];
  return build ?? (builds.length === 1 ? builds[0] : undefined);
};
const attempt = async (work: () => Promise<ReturnType<typeof reply>>) => {
  try {
    return await work();
  } catch (error) {
    return failure(error instanceof Error ? error.message : String(error));
  }
};

export function createServer(): McpServer {
  const server = new McpServer({ name: "pmp", version: pkg.version });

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
      inputSchema: { folder, subject, build: build.optional(), "as-of": asOf, revision },
      annotations: READ_ONLY,
    },
    async (args) => {
      if (args.revision && !args.build) return failure("revision needs build: a revision belongs to one build.");
      const view = queries.describe(await open(args.folder), args.subject, {
        build: args.build,
        asOf: moment(args["as-of"]),
        revision: args.revision,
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
      inputSchema: { folder, build, "as-of": asOf, revision },
      annotations: READ_ONLY,
    },
    async (args) => reply(queries.states(await open(args.folder), args.build, moment(args["as-of"]), args.revision)),
  );

  server.registerTool(
    "flags",
    {
      description:
        "Findings a person should look at in one build: link mismatches and links seen that nobody recorded.",
      inputSchema: { folder, build, "as-of": asOf, revision },
      annotations: READ_ONLY,
    },
    async (args) => reply(queries.flags(await open(args.folder), args.build, moment(args["as-of"]), args.revision)),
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
        "A draft as a requirements document: what to build, conditions and time bounds, what it must not affect, what's still undecided, and acceptance checks, each with a stable ID. Build to it, then observe each check.",
      inputSchema: {
        folder,
        draft: draftName,
        build: build.optional(),
      },
      annotations: READ_ONLY,
    },
    async (args) =>
      attempt(async () => {
        const snapshot = await open(args.folder);
        const draft = readDraft(args.folder, args.draft);
        return {
          content: [{ type: "text" as const, text: requirements(snapshot, draft, only(snapshot, args.build)) }],
        };
      }),
  );

  server.registerTool(
    "review-draft",
    {
      description:
        "What a draft would change, before it's confirmed: effects further on it doesn't link to yet, what it newly reaches (with side effects), what confirming would write, and whether it's ready. Ask the person about every open effect and every side effect that reaches people or anything outside the product.",
      inputSchema: { folder, draft: draftName, build: build.optional() },
      annotations: READ_ONLY,
    },
    async (args) =>
      attempt(async () => {
        const snapshot = await open(args.folder);
        const text = readFileSync(draftFile(args.folder, args.draft), "utf8");
        return reply(reviewDraftFile(snapshot, args.draft, text, only(snapshot, args.build)));
      }),
  );

  server.registerTool(
    "confirm-draft",
    {
      description:
        "Writes a ready draft into the spec as intents, raises the spec's version and removes the draft. Only on a person's explicit instruction, after showing them review-draft's plan and open effects (RFC 0008). Returns the files written, the new version, what to verify, and the requirements.",
      inputSchema: {
        folder,
        draft: draftName,
        instructed: z.literal(true).describe("True only when a person has explicitly told you to confirm this draft"),
        build: build.optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async (args) =>
      attempt(async () => {
        const snapshot = await open(args.folder);
        const path = draftFile(args.folder, args.draft);
        const text = readFileSync(path, "utf8");
        const target = only(snapshot, args.build);
        const review = reviewDraftFile(snapshot, args.draft, text, target);
        if (!review.ready) return failure(`Not ready to confirm. ${review.blockers.join(" ")}`);
        const draft = parseDraft(args.draft, text);
        const written = await confirm(args.folder, { subjects: review.plan.subjects, bump: review.plan.bump });
        rmSync(path);
        return reply({ ...written, touched: touched(draft), requirements: requirements(snapshot, draft, target) });
      }),
  );

  const said: Record<string, { key: string; describe: string }> = {
    change: { key: "change", describe: "The change, in the person's words" },
    explain: { key: "question", describe: "The person's question" },
  };
  for (const skill of readSkills()) {
    const argument = said[skill.name];
    server.registerPrompt(
      skill.name,
      {
        description: skill.description,
        ...(argument && { argsSchema: { [argument.key]: z.string().optional().describe(argument.describe) } }),
      },
      (args: Record<string, string | undefined>) => {
        const words = argument && args[argument.key];
        const text = words ? `${skill.body}\n\nThe person said: ${words}` : skill.body;
        return { messages: [{ role: "user" as const, content: { type: "text" as const, text } }] };
      },
    );
  }

  return server;
}
