import { compareSnapshots } from "./change.ts";
import { flags as findFlags, lint } from "./flags.ts";
import { downstream as reach, linkGraph, type LinkRecord } from "./graph.ts";
import { describe as view, search as find, type Match } from "./query.ts";
import { states as work } from "./states.ts";
import type { Finding, Id, Level, Link, Snapshot, State, Statement } from "./types.ts";

export interface LinkAnswer {
  from: Id;
  kind: string;
  to: Id;
  within?: string;
}

export interface FindingAnswer {
  code: string;
  level: Level;
  message: string;
  file?: string;
  subject?: Id;
  link?: LinkAnswer;
  path?: LinkAnswer[];
}

export interface ReachAnswer extends LinkAnswer {
  depth: number;
  path: LinkAnswer[];
}

export interface StatesAnswer {
  targets: Record<string, State>;
  links: (LinkAnswer & { state: State })[];
}

export interface SubjectAnswer {
  id: Id;
  kind: "subject" | "invariant";
  parent?: Id;
  children: Id[];
  intent?: Statement;
  tags: Id[];
  "side-effects": string[];
  retired: boolean;
  references: string[];
  claims: {
    build: Id;
    "same-as-intent": boolean;
    claim?: Statement;
    source?: string;
    revision?: string;
    "links-claimed": boolean;
  }[];
  "links-out": (LinkAnswer & { records: LinkRecord[] })[];
  "links-in": (LinkAnswer & { records: LinkRecord[] })[];
  states: { build: Id; target: string; state: State; revision?: string }[];
}

export interface Moment {
  build?: Id | undefined;
  asOf?: number | undefined;
  revision?: string | undefined;
}

export function link({ from, kind, to, within }: Link): LinkAnswer {
  return { from, kind, to, ...(within && { within }) };
}

function finding({ code, level, message, file, subject, link: found, path }: Finding): FindingAnswer {
  return {
    code,
    level,
    message,
    ...(file && { file }),
    ...(subject && { subject }),
    ...(found && { link: link(found) }),
    ...(path && { path: path.map(link) }),
  };
}

export function validate(snapshot: Snapshot): FindingAnswer[] {
  return [...snapshot.findings, ...lint(snapshot)].map(finding);
}

export function search(snapshot: Snapshot, query: string): Match[] {
  return find(snapshot, query);
}

export function describe(
  snapshot: Snapshot,
  subject: Id,
  { build, asOf = Date.now(), revision }: Moment = {},
): SubjectAnswer | undefined {
  const found = view(snapshot, subject, asOf, build, revision);
  if (!found) return undefined;
  const recorded = (each: Link & { records: LinkRecord[] }) => ({ ...link(each), records: each.records });
  return {
    id: found.id,
    kind: found.kind,
    ...(found.parent && { parent: found.parent }),
    children: found.children,
    ...(found.intent && { intent: found.intent }),
    tags: found.tags,
    "side-effects": found.sideEffects,
    retired: found.retired,
    references: found.references,
    claims: found.claims.map((claim) => ({
      build: claim.build,
      "same-as-intent": claim.sameAsIntent,
      ...(claim.statement && { claim: claim.statement }),
      ...(claim.source && { source: claim.source }),
      ...(claim.revision && { revision: claim.revision }),
      "links-claimed": claim.linksClaimed,
    })),
    "links-out": found.linksOut.map(recorded),
    "links-in": found.linksIn.map(recorded),
    states: found.states,
  };
}

export function downstream(snapshot: Snapshot, subject: Id, { build }: Moment = {}): ReachAnswer[] {
  const graph = linkGraph(snapshot.spec, build ? snapshot.builds.get(build) : undefined);
  return reach(graph, subject).map(({ link: found, depth, path }) => ({ ...link(found), depth, path: path.map(link) }));
}

export function states(snapshot: Snapshot, build: Id, asOf = Date.now(), revision?: string): StatesAnswer {
  const result = work(snapshot, build, asOf, revision);
  return {
    targets: Object.fromEntries(result.targets),
    links: result.links.map(({ link: found, state }) => ({ ...link(found), state })),
  };
}

export function flags(snapshot: Snapshot, build: Id, asOf = Date.now(), revision?: string): FindingAnswer[] {
  return findFlags(snapshot, build, asOf, revision).map(finding);
}

export function compare(before: Snapshot, after: Snapshot, build?: Id): FindingAnswer[] {
  return compareSnapshots(before, after, build).map(finding);
}
