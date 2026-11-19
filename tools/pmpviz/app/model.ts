import {
  describe,
  flags,
  isEffect,
  linkGraph,
  lint,
  states,
  subjectIds,
  type Finding,
  type GraphLink,
  type Id,
  type Snapshot,
  type State,
  type SubjectView,
} from "core";

export interface Model {
  snapshot: Snapshot;
  build: Id | undefined;
  ids: Id[];
  links: GraphLink[];
  subjectState: (id: Id) => State | undefined;
  linkState: (link: GraphLink) => State | undefined;
  findings: Finding[];
  describe: (id: Id) => SubjectView | undefined;
  isEffect: (kind: string) => boolean;
}

const key = (link: { from: Id; kind: string; to: Id }) => `${link.from} ${link.kind} ${link.to}`;

export function model(snapshot: Snapshot, build: Id | undefined, asOf: number): Model {
  const graph = linkGraph(snapshot.spec, build ? snapshot.builds.get(build) : undefined);
  const buildFlags = build ? flags(snapshot, build, asOf) : [];
  const unrecorded: GraphLink[] = buildFlags
    .filter((finding) => finding.code === "unrecorded-link" && finding.link)
    .map((finding) => ({ ...finding.link!, records: [] }));
  const result = build ? states(snapshot, build, asOf) : undefined;
  const linkStates = new Map(result?.links.map(({ link, state }) => [key(link), state]));

  return {
    snapshot,
    build,
    ids: subjectIds(snapshot),
    links: [...graph, ...unrecorded],
    subjectState: (id) => {
      if (!result) return undefined;
      const own = result.targets.get(id);
      if (own) return own;
      const rows = [...result.targets].filter(([target]) => target.startsWith(`${id}#`)).map(([, state]) => state);
      return worst(rows);
    },
    linkState: (link) => linkStates.get(key(link)),
    findings: [...snapshot.findings, ...lint(snapshot), ...buildFlags],
    describe: (id) => describe(snapshot, id, asOf, build),
    isEffect: (kind) => isEffect(snapshot.spec, kind),
  };
}

const SEVERITY: State[] = [
  "bug",
  "mismatch",
  "improvement",
  "stale-claim",
  "wanted-not-built",
  "unverified",
  "unconstrained",
  "settled",
];

function worst(rows: State[]): State | undefined {
  return SEVERITY.find((state) => rows.includes(state));
}

export const STATE_LABEL: Record<State, string> = {
  settled: "Settled",
  unverified: "Not checked recently",
  improvement: "Improvement to build",
  "stale-claim": "Claim out of date",
  bug: "Bug",
  mismatch: "Mismatch, not yet read",
  "wanted-not-built": "Wanted, not built",
  unconstrained: "Unconstrained",
};

export const STATE_ORDER: State[] = [
  "wanted-not-built",
  "mismatch",
  "improvement",
  "stale-claim",
  "bug",
  "unverified",
  "settled",
  "unconstrained",
];

type Skill = "build" | "observe" | "change";

export const STATE_GUIDE: Record<State, { means: string; next: string; skill: Skill }> = {
  "wanted-not-built": {
    means: "It's intended, and this build doesn't claim to do it.",
    next: "Build it, add it to the build's claims, then check it.",
    skill: "build",
  },
  mismatch: {
    means: "The intent and the claim say different things, and no recent check shows which one the build does.",
    next: "Check it on a running build. The result makes it an improvement to build, a claim out of date, or a bug.",
    skill: "observe",
  },
  improvement: {
    means: "The build does what its claim says, not what's intended.",
    next: "Change the build to do what's intended, update the claim, then check it.",
    skill: "build",
  },
  "stale-claim": {
    means: "The build does what's intended, and the claim still describes something else.",
    next: "Update the claim to say what the build does now.",
    skill: "build",
  },
  bug: {
    means: "The build doesn't do what anyone described.",
    next: "Fix the build, or correct the claim if it was wrong, then check it.",
    skill: "build",
  },
  unverified: {
    means: "The intent and the claim agree, and nobody has checked it recently.",
    next: "Check it on a running build.",
    skill: "observe",
  },
  settled: {
    means: "The build does what's intended, and a recent check shows it.",
    next: "Nothing. Check it again before the check gets old.",
    skill: "observe",
  },
  unconstrained: {
    means: "The build does this, and nobody has said what it should do.",
    next: "Nothing, unless it matters. Then a person writes its intent in a draft.",
    skill: "change",
  },
};

export function title(id: Id): string {
  const last = id.slice(id.lastIndexOf("/") + 1);
  return last.charAt(0).toUpperCase() + last.slice(1).replaceAll("-", " ");
}

export function fullTitle(id: Id): string {
  const parts = id.split("/");
  return parts.length === 1 ? title(id) : `${title(parts.slice(0, -1).join("/"))} › ${title(id)}`;
}
