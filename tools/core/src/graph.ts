import type { Build, Id, Kind, Link, LinkKind, Spec } from "./types.ts";
import { linkKey } from "./values.ts";

export const CORE_KINDS: ReadonlyMap<Kind, LinkKind> = new Map([
  ["leads-to", { meaning: "The next step a user can take from here.", effect: false }],
  ["triggers", { meaning: "When this happens, that happens too.", effect: true }],
  ["changes", { meaning: "This alters the state of that subject.", effect: true }],
]);

export type LinkRecord = "intended" | "claimed";

export interface GraphLink extends Link {
  records: LinkRecord[];
}

export interface Reach {
  link: GraphLink;
  depth: number;
  path: GraphLink[];
}

export function kindOf(spec: Spec | undefined, kind: Kind): LinkKind | undefined {
  return CORE_KINDS.get(kind) ?? spec?.linkKinds.get(kind);
}

export function isEffect(spec: Spec | undefined, kind: Kind): boolean {
  return kindOf(spec, kind)?.effect ?? false;
}

export function intendedLinks(spec: Spec | undefined): Link[] {
  return [...(spec?.subjects.values() ?? [])].filter((subject) => !subject.retired).flatMap((subject) => subject.links);
}

export function claimedLinks(build: Build | undefined): Link[] {
  return [...(build?.claims?.subjects.values() ?? [])].flatMap((claim) => claim.links ?? []);
}

export function linkGraph(spec: Spec | undefined, build?: Build): GraphLink[] {
  const links = new Map<string, GraphLink>();
  const add = (link: Link, record: LinkRecord) => {
    const key = linkKey(link);
    const existing = links.get(key);
    if (existing) existing.records.push(record);
    else links.set(key, { ...link, records: [record] });
  };
  for (const link of intendedLinks(spec)) add(link, "intended");
  for (const link of claimedLinks(build)) add(link, "claimed");
  return [...links.values()];
}

export function downstream(links: Link[], start: Id): Reach[] {
  const leaving = new Map<Id, GraphLink[]>();
  for (const link of links) {
    const from = leaving.get(link.from) ?? leaving.set(link.from, []).get(link.from)!;
    from.push(link as GraphLink);
  }
  const reached: Reach[] = [];
  const visited = new Set<Id>([start]);
  let frontier: { id: Id; path: GraphLink[] }[] = [{ id: start, path: [] }];
  for (let depth = 1; frontier.length > 0; depth++) {
    const next: typeof frontier = [];
    for (const { id, path } of frontier) {
      for (const link of leaving.get(id) ?? []) {
        const route = [...path, link];
        reached.push({ link, depth, path: route });
        if (!visited.has(link.to)) {
          visited.add(link.to);
          next.push({ id: link.to, path: route });
        }
      }
    }
    frontier = next;
  }
  return reached;
}
