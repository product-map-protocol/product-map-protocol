import { linkGraph, type GraphLink } from "./graph.ts";
import { states } from "./states.ts";
import type { Id, Snapshot, State, Statement } from "./types.ts";
import { parentOf } from "./values.ts";

export interface ClaimView {
  build: Id;
  sameAsIntent: boolean;
  statement?: Statement;
  source?: string;
  revision?: string;
  linksClaimed: boolean;
}

export interface SubjectView {
  id: Id;
  kind: "subject" | "invariant";
  parent?: Id;
  children: Id[];
  intent?: Statement;
  tags: Id[];
  sideEffects: string[];
  retired: boolean;
  references: string[];
  claims: ClaimView[];
  linksOut: GraphLink[];
  linksIn: GraphLink[];
  states: { build: Id; target: string; state: State; revision?: string }[];
}

export interface Match {
  id: Id;
  text: string;
  score: number;
}

export function subjectIds(snapshot: Snapshot): Id[] {
  const ids = new Set<Id>(snapshot.spec?.subjects.keys());
  for (const build of snapshot.builds.values()) {
    for (const id of build.claims?.subjects.keys() ?? []) ids.add(id);
  }
  return [...ids].sort();
}

export function describe(
  snapshot: Snapshot,
  id: Id,
  asOf: number,
  build?: Id,
  revision?: string,
): SubjectView | undefined {
  const { spec } = snapshot;
  const subject = spec?.subjects.get(id);
  const invariant = spec?.invariants.get(id);
  const builds = [...snapshot.builds.values()];
  const claims = builds.flatMap((each) => {
    const claim = each.claims?.subjects.get(id) ?? each.claims?.invariants.get(id);
    if (!claim) return [];
    return [
      {
        build: each.id,
        sameAsIntent: claim.sameAsIntent,
        ...(claim.statement && { statement: claim.statement }),
        ...(claim.source && { source: claim.source }),
        ...(each.claims?.revision && { revision: each.claims.revision }),
        linksClaimed: claim.links !== undefined,
      },
    ];
  });
  if (!subject && !invariant && claims.length === 0) return undefined;

  const graph = linkGraph(spec, build ? snapshot.builds.get(build) : undefined);
  const parent = parentOf(id);
  const intent = subject?.intent ?? invariant?.intent;

  return {
    id,
    kind: invariant ? "invariant" : "subject",
    ...(parent && { parent }),
    children: subjectIds(snapshot).filter((other) => parentOf(other) === id),
    ...(intent && { intent }),
    tags: subject?.tags ?? invariant?.tags ?? [],
    sideEffects: subject?.sideEffects ?? [],
    retired: subject?.retired ?? invariant?.retired ?? false,
    references: subject?.references ?? invariant?.references ?? [],
    claims,
    linksOut: graph.filter((link) => link.from === id),
    linksIn: graph.filter((link) => link.to === id),
    states: builds.flatMap(({ id: buildId }) => {
      const result = states(snapshot, buildId, asOf, buildId === build ? revision : undefined);
      return [...result.targets]
        .filter(([target]) => target === id || target.startsWith(`${id}#`))
        .map(([target, state]) => {
          const seen = result.revisions.get(target);
          return { build: buildId, target, state, ...(seen && { revision: seen }) };
        });
    }),
  };
}

export function search(snapshot: Snapshot, query: string): Match[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const matches: Match[] = [];
  for (const id of subjectIds(snapshot)) {
    const statements = [
      snapshot.spec?.subjects.get(id)?.intent,
      ...[...snapshot.builds.values()].map((build) => build.claims?.subjects.get(id)?.statement),
    ].filter((statement): statement is Statement => Boolean(statement));
    const texts = statements.flatMap((statement) => [
      statement.text,
      ...(statement.given ?? []),
      ...(statement.examples ?? []).flatMap((row) => Object.values(row).map(String)),
    ]);
    const haystack = `${id} ${texts.join(" ")}`.toLowerCase();
    if (!words.every((word) => haystack.includes(word))) continue;
    const score = words.reduce((total, word) => total + (id.includes(word) ? 2 : 1), 0);
    matches.push({ id, text: statements[0]?.text ?? "", score });
  }
  return matches.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}
