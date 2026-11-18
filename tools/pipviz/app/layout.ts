import { downstream, type GraphLink, type Id } from "core";

export interface Placed {
  id: Id;
  x: number;
  y: number;
  depth: number;
  outside?: boolean;
}

export interface Layout {
  nodes: Placed[];
  edges: GraphLink[];
  rings: number[];
}

export const RING = { x: 250, y: 140 };
const COLUMN = 260;
const ROW = 96;

export function ripple(links: GraphLink[], center: Id): Layout {
  const reached = downstream(links, center);
  const children = new Map<Id, Id[]>();
  const depthOf = new Map<Id, number>([[center, 0]]);
  for (const { link, depth } of reached) {
    if (depthOf.has(link.to)) continue;
    depthOf.set(link.to, depth);
    const siblings = children.get(link.from) ?? children.set(link.from, []).get(link.from)!;
    siblings.push(link.to);
  }

  const leaves = new Map<Id, number>();
  const count = (id: Id): number => {
    const own = children.get(id) ?? [];
    const total = own.length === 0 ? 1 : own.reduce((sum, child) => sum + count(child), 0);
    leaves.set(id, total);
    return total;
  };
  count(center);

  const nodes: Placed[] = [];
  const place = (id: Id, from: number, to: number) => {
    const depth = depthOf.get(id)!;
    const angle = (from + to) / 2;
    nodes.push({ id, depth, x: depth * RING.x * Math.cos(angle), y: depth * RING.y * Math.sin(angle) });
    let start = from;
    for (const child of children.get(id) ?? []) {
      const span = ((to - from) * leaves.get(child)!) / leaves.get(id)!;
      place(child, start, start + span);
      start += span;
    }
  };
  place(center, -Math.PI, Math.PI);

  const placed = new Set(nodes.map((node) => node.id));
  const deepest = Math.max(0, ...depthOf.values());
  return {
    nodes,
    edges: links.filter((link) => placed.has(link.from) && placed.has(link.to) && link.from !== link.to),
    rings: Array.from({ length: deepest }, (_, index) => index + 1),
  };
}

export function stepsAround(links: GraphLink[], start: Id, isStep: (kind: string) => boolean): Id[] {
  const neighbours = new Map<Id, Id[]>();
  for (const link of links) {
    if (!isStep(link.kind)) continue;
    (neighbours.get(link.from) ?? neighbours.set(link.from, []).get(link.from)!).push(link.to);
    (neighbours.get(link.to) ?? neighbours.set(link.to, []).get(link.to)!).push(link.from);
  }
  const reached = new Set<Id>([start]);
  const queue = [start];
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    for (const next of neighbours.get(id) ?? []) {
      if (!reached.has(next)) {
        reached.add(next);
        queue.push(next);
      }
    }
  }
  return [...reached];
}

export interface Context {
  chain: Id[];
  trail: Id[];
}

export function context(links: GraphLink[], id: Id, isStep: (kind: string) => boolean): Context | undefined {
  const own = stepsAround(links, id, isStep);
  if (own.length > 1) return { chain: own, trail: [] };
  const towards = new Map<Id, Id>();
  const queue = [id];
  for (let at = queue.shift(); at !== undefined; at = queue.shift()) {
    for (const link of links) {
      if (link.to !== at || link.from === id || towards.has(link.from)) continue;
      towards.set(link.from, at);
      const chain = stepsAround(links, link.from, isStep);
      if (chain.length > 1) {
        const trail = [at];
        while (trail.at(-1) !== id) trail.push(towards.get(trail.at(-1)!)!);
        return { chain, trail };
      }
      queue.push(link.from);
    }
  }
  const reachers = [...new Set(links.filter((link) => link.to === id && link.from !== id).map((link) => link.from))];
  return reachers.length > 0 ? { chain: reachers, trail: [id] } : undefined;
}

export interface Journey {
  start: Id;
  steps: Id[];
}

export function rankSteps(links: GraphLink[], chain: Id[], isStep: (kind: string) => boolean): Map<Id, number> {
  const inside = new Set(chain);
  const steps = links.filter((link) => isStep(link.kind) && inside.has(link.from) && inside.has(link.to));
  const rank = new Map<Id, number>(chain.map((id) => [id, 0]));
  for (let pass = 0; pass < chain.length; pass++) {
    let moved = false;
    for (const link of steps) {
      const next = rank.get(link.from)! + 1;
      if (next > rank.get(link.to)! && next < chain.length) {
        rank.set(link.to, next);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return rank;
}

export function journeys(links: GraphLink[], isStep: (kind: string) => boolean): Journey[] {
  const seen = new Set<Id>();
  const found: Journey[] = [];
  for (const link of links) {
    if (!isStep(link.kind) || seen.has(link.from)) continue;
    const chain = stepsAround(links, link.from, isStep);
    for (const id of chain) seen.add(id);
    if (chain.length < 2) continue;
    const rank = rankSteps(links, chain, isStep);
    const inside = new Set(chain);
    const stepLinks = links.filter((each) => isStep(each.kind) && inside.has(each.from) && inside.has(each.to));
    const reach = (id: Id) => downstream(stepLinks, id).length;
    const start = chain
      .filter((id) => rank.get(id) === 0)
      .sort((a, b) => reach(b) - reach(a) || a.localeCompare(b))[0]!;
    const steps = [...chain].sort(
      (a, b) => rank.get(a)! - rank.get(b)! || Number(b === start) - Number(a === start) || a.localeCompare(b),
    );
    found.push({ start, steps });
  }
  return found.sort((a, b) => b.steps.length - a.steps.length || a.start.localeCompare(b.start));
}

export function flow(links: GraphLink[], chain: Id[], leadsTo: (kind: string) => boolean, trail: Id[] = []): Layout {
  const inside = new Set(chain);
  const rank = rankSteps(links, chain, leadsTo);

  const outside = [
    ...new Set(links.filter((link) => inside.has(link.from) && !inside.has(link.to)).map((link) => link.to)),
  ];
  const lastColumn = Math.max(0, ...rank.values()) + 1;
  const columns = new Map<number, Id[]>();
  for (const id of chain) (columns.get(rank.get(id)!) ?? columns.set(rank.get(id)!, []).get(rank.get(id)!)!).push(id);
  if (outside.length > 0) columns.set(lastColumn, outside);

  const nodes: Placed[] = [];
  for (const [column, ids] of columns) {
    ids.forEach((id, row) =>
      nodes.push({
        id,
        depth: column,
        x: column * COLUMN,
        y: (row - (ids.length - 1) / 2) * ROW,
        ...(column === lastColumn && outside.length > 0 && { outside: true }),
      }),
    );
  }
  const row = nodes.find((node) => node.id === trail[0])?.y ?? 0;
  trail.slice(1).forEach((id, index) => {
    const column = lastColumn + 1 + index;
    nodes.push({ id, depth: column, x: column * COLUMN, y: row, outside: true });
  });
  const shown = new Set(nodes.map((node) => node.id));
  const onTrail = new Set(trail);
  return {
    nodes,
    edges: links.filter(
      (link) =>
        (inside.has(link.from) || (onTrail.has(link.from) && onTrail.has(link.to))) &&
        shown.has(link.to) &&
        link.from !== link.to,
    ),
    rings: [],
  };
}

const AREA_COLUMN = 340;
const AREA_ROW = 74;

export function overview(links: GraphLink[], ids: Id[]): Layout {
  const areaOf = (id: Id) => id.split("/")[0]!;
  const areas = new Map<Id, Id[]>();
  for (const id of ids) areas.set(areaOf(id), [...(areas.get(areaOf(id)) ?? []), id]);
  const receives = new Map<Id, number>();
  for (const link of links) {
    if (areaOf(link.from) === areaOf(link.to)) continue;
    receives.set(areaOf(link.to), (receives.get(areaOf(link.to)) ?? 0) + 1);
    receives.set(areaOf(link.from), (receives.get(areaOf(link.from)) ?? 0) - 1);
  }
  const columns = [...areas.entries()]
    .sort(([a], [b]) => (receives.get(a) ?? 0) - (receives.get(b) ?? 0))
    .map(([, members]) => {
      const rank = rankSteps(links, members, () => true);
      return [...members].sort((a, b) => rank.get(a)! - rank.get(b)!);
    });
  const nodes = columns.flatMap((members, column) =>
    members.map((id, row) => ({ id, depth: column, x: column * AREA_COLUMN, y: row * AREA_ROW })),
  );
  const inside = new Set(ids);
  return {
    nodes,
    edges: links.filter((link) => inside.has(link.from) && inside.has(link.to) && link.from !== link.to),
    rings: [],
  };
}
