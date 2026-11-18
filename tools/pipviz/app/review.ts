import { Ajv2020, type ErrorObject } from "ajv/dist/2020.js";
import { queries, type FindingAnswer, type Id, type LinkAnswer, type Snapshot } from "core";
import { parse } from "yaml";
import spec from "../../../schema/v0.1/spec.schema.json" with { type: "json" };
import schema from "../schema/draft.schema.json" with { type: "json" };
import { planConfirmation, type Plan } from "./confirming.ts";
import { applyDraft, openFlags, parseDraft, type Draft } from "./drafts.ts";

export interface Reached {
  id: Id;
  depth: number;
  path: LinkAnswer[];
  "side-effects": string[];
}

export interface Review {
  flags: FindingAnswer[];
  reached: Reached[];
  plan: Plan;
  invalid: FindingAnswer[];
  stale: boolean;
  ready: boolean;
  blockers: string[];
}

const BASE = "https://product-intents.invalid/";
const ajv = new Ajv2020({ allErrors: true, strict: false, validateFormats: false });
// The draft schema refers to the spec schema by relative path, so both need ids under one base.
ajv.addSchema(spec, `${BASE}schema/v0.1/spec.schema.json`);
const check = ajv.compile({ ...schema, $id: `${BASE}tools/pipviz/schema/draft.schema.json` });

function describe(error: ErrorObject): string {
  const at = error.instancePath || "(root)";
  const key = error.params.additionalProperty;
  return key === undefined ? `${at}: ${error.message}` : `${at}: unknown key '${key}'`;
}

export function draftProblems(text: string): string[] {
  let data: unknown;
  try {
    data = parse(text);
  } catch (error) {
    return [`(root): ${error instanceof Error ? error.message : String(error)}`];
  }
  if (check(data)) return [];
  return (check.errors ?? []).filter((error) => error.keyword !== "if").map(describe);
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function reviewDraft(snapshot: Snapshot, draft: Draft, build: Id | undefined): Review {
  const drafted = applyDraft(snapshot, draft);
  const flags = openFlags(draft, queries.compare(snapshot, drafted, build));
  const steps = new Set(draft.steps.map((step) => step.id));
  const before = new Set(
    draft.steps.flatMap((step) => queries.downstream(snapshot, step.id, { build }).map((each) => each.to)),
  );
  const reached = new Map<Id, Reached>();
  for (const step of steps) {
    for (const each of queries.downstream(drafted, step, { build })) {
      if (steps.has(each.to) || before.has(each.to)) continue;
      const known = reached.get(each.to);
      if (known && known.depth <= each.depth) continue;
      reached.set(each.to, {
        id: each.to,
        depth: each.depth,
        path: each.path,
        "side-effects": drafted.spec?.subjects.get(each.to)?.sideEffects ?? [],
      });
    }
  }

  const existing = new Set(queries.validate(snapshot).map((finding) => `${finding.code} ${finding.message}`));
  const invalid = queries
    .validate(drafted)
    .filter((finding) => finding.level === "error" && !existing.has(`${finding.code} ${finding.message}`));
  const version = snapshot.spec?.version;
  const stale = draft.specVersion !== version;
  const plan = planConfirmation(snapshot, draft, build);

  const open = flags.filter((flag) => flag.code === "unlinked-downstream-effect").length;
  const blockers = [
    ...(open > 0
      ? [
          `${plural(open, "effect further on isn't", "effects further on aren't")} linked or decided as not affected yet.`,
        ]
      : []),
    ...flags.filter((flag) => flag.code !== "unlinked-downstream-effect").map((flag) => flag.message),
    ...(stale ? [`The draft was made against spec version ${draft.specVersion}, and the spec is now ${version}.`] : []),
    ...invalid.map((finding) => `The change would make the product invalid: ${finding.message}`),
    ...plan.needIntent.map((id) => `${id} is new and needs an intent.`),
  ];
  return {
    flags,
    reached: [...reached.values()].sort((a, b) => a.depth - b.depth || a.id.localeCompare(b.id)),
    plan,
    invalid,
    stale,
    ready: blockers.length === 0,
    blockers,
  };
}

export function touched(draft: Draft): Id[] {
  const ids = [
    ...draft.steps.flatMap((step) => [step.id, ...step.links.map((link) => link.to)]),
    ...draft.notAffected.map((link) => link.to),
    ...draft.removeLinks.flatMap((link) => [link.from, link.to]),
  ];
  return [...new Set(ids)].sort();
}

export function reviewDraftFile(snapshot: Snapshot, name: string, text: string, build: Id | undefined): Review {
  const problems = draftProblems(text).map((problem) => `The draft file has a problem: ${problem}`);
  const review = reviewDraft(snapshot, parseDraft(name, text), build);
  const blockers = [...problems, ...review.blockers];
  return { ...review, blockers, ready: blockers.length === 0 };
}
