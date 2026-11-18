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

export function title(id: Id): string {
  const last = id.slice(id.lastIndexOf("/") + 1);
  return last.charAt(0).toUpperCase() + last.slice(1).replaceAll("-", " ");
}

export function fullTitle(id: Id): string {
  const parts = id.split("/");
  return parts.length === 1 ? title(id) : `${title(parts.slice(0, -1).join("/"))} › ${title(id)}`;
}
