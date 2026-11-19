import { claimedLinks, intendedLinks } from "./graph.ts";
import type { Build, Checked, Claim, Id, Link, Observation, Result, Snapshot, State, Statement } from "./types.ts";
import { linkKey } from "./values.ts";

export interface LinkState {
  link: Link;
  state: State;
  mismatched: boolean;
}

export interface States {
  targets: Map<string, State>;
  revisions: Map<string, string>;
  links: LinkState[];
}

const EITHER: Checked[] = ["intent", "claim", "both"];
const INTENT: Checked[] = ["intent", "both"];
const CLAIM: Checked[] = ["claim", "both"];

export function states(snapshot: Snapshot, buildId: Id, asOf: number, revision?: string): States {
  const spec = snapshot.spec;
  const build = snapshot.builds.get(buildId) ?? { id: buildId, reports: [] };
  const since = asOf - (spec?.settledWithinMs ?? 0);
  const recent = build.reports
    .flatMap((report) => report.results)
    .filter((observation) => observation.at <= asOf && observation.at >= since)
    .filter((observation) => revision === undefined || observation.revision === revision)
    .sort((a, b) => b.at - a.at);

  const newest = (target: string, checked: Checked[]): Observation | undefined =>
    recent.find((observation) => observation.target === target && checked.includes(observation.checked));
  const latest = (target: string, checked: Checked[]): Result | undefined => newest(target, checked)?.result;

  const targets = new Map<string, State>();
  const revisions = new Map<string, string>();
  const assess = (id: Id, intent: Statement | undefined, claim: Claim | undefined) => {
    for (const target of targetsOf(id, intent ?? claim?.statement)) {
      const seen = newest(target, EITHER)?.revision;
      if (seen) revisions.set(target, seen);
      if (!claim) targets.set(target, "wanted-not-built");
      else if (!intent) targets.set(target, "unconstrained");
      else if (claim.sameAsIntent || sameStatement(intent, claim.statement))
        targets.set(target, readSame(latest(target, EITHER)));
      else targets.set(target, readDiffering(latest(target, INTENT), latest(target, CLAIM)));
    }
  };

  for (const subject of spec?.subjects.values() ?? []) {
    if (!subject.retired) assess(subject.id, subject.intent, build.claims?.subjects.get(subject.id));
  }
  for (const invariant of spec?.invariants.values() ?? []) {
    if (!invariant.retired) assess(invariant.id, invariant.intent, build.claims?.invariants.get(invariant.id));
  }
  for (const claims of [build.claims?.subjects, build.claims?.invariants]) {
    for (const claim of claims?.values() ?? []) {
      if (!spec?.subjects.has(claim.id) && !spec?.invariants.has(claim.id)) assess(claim.id, undefined, claim);
    }
  }

  return { targets, revisions, links: linkStates(snapshot, build, recent) };
}

function linkStates(snapshot: Snapshot, build: Build, recent: Observation[]): LinkState[] {
  const observed = new Map<string, Result>();
  for (const observation of recent) {
    for (const link of observation.links) {
      const key = linkKey(link);
      if (!observed.has(key)) observed.set(key, link.result);
    }
  }

  const claimed = new Map(claimedLinks(build).map((link) => [linkKey(link), link]));
  const intended = intendedLinks(snapshot.spec);
  const result: LinkState[] = intended.map((link) => {
    const claim = build.claims?.subjects.get(link.from);
    if (claim?.links === undefined) return { link, state: "wanted-not-built", mismatched: false };
    const match = claimed.get(linkKey(link));
    const seen = observed.get(linkKey(link));
    if (match && match.within === link.within) return { link, state: readSame(seen), mismatched: false };
    if (match) return { link, state: seen === "does-not-match" ? "bug" : "mismatch", mismatched: true };
    return { link, state: readDiffering(seen, invert(seen)), mismatched: true };
  });

  const intendedKeys = new Set(intended.map(linkKey));
  for (const link of claimed.values()) {
    if (!intendedKeys.has(linkKey(link))) result.push({ link, state: "unconstrained", mismatched: false });
  }
  return result;
}

function readSame(result: Result | undefined): State {
  if (result === "matches") return "settled";
  if (result === "does-not-match") return "bug";
  return "unverified";
}

function readDiffering(intent: Result | undefined, claim: Result | undefined): State {
  if (intent === "matches") return "stale-claim";
  if (intent === "does-not-match" && claim === "matches") return "improvement";
  if (intent === "does-not-match" && claim === "does-not-match") return "bug";
  return "mismatch";
}

function invert(result: Result | undefined): Result | undefined {
  if (result === "matches") return "does-not-match";
  if (result === "does-not-match") return "matches";
  return result;
}

function targetsOf(id: Id, statement: Statement | undefined): string[] {
  const rows = statement?.examples;
  return rows ? rows.map((row) => `${id}#${row.id}`) : [id];
}

export function sameStatement(a: Statement | undefined, b: Statement | undefined): boolean {
  return canonical(a) === canonical(b);
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}
