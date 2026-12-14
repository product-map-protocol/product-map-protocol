export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Stop {
  target: string;
  title: string;
  body: string;
}

export const STOPS: Stop[] = [
  {
    target: "map",
    title: "The map",
    body: "The part you picked sits in the middle, with what it leads to and what it sets off around it. Click any part to move to it.",
  },
  {
    target: "views",
    title: "Ways to look at it",
    body: "See what a part affects, the flow it belongs to, the whole product at once, or what isn't described yet.",
  },
  {
    target: "legend",
    title: "Where each part stands",
    body: "The colour of a part says whether the build does what's intended, and whether anyone has checked. Open What these mean to see what to do about each.",
  },
  {
    target: "journeys",
    title: "Journeys",
    body: "The paths people take through the product. Pick one to follow it, or find any part by name above.",
  },
  {
    target: "inspector",
    title: "The part itself",
    body: "What the part is meant to do, what this build does, where it stands and what to do next, and everything it links to.",
  },
  {
    target: "draft",
    title: "Changing the product",
    body: "Start a draft to try a change on the map. You make the change, decide what it affects further on, then confirm it. The spec stays as it is until you do.",
  },
];

const MARGIN = 8;

export type Side = "below" | "above" | "right" | "left";

export function placeCard(
  target: Box,
  card: { width: number; height: number },
  viewport: Box,
  gap = 12,
  order: readonly Side[] = ["below", "above", "right", "left"],
) {
  const clampX = (x: number) => Math.max(MARGIN, Math.min(x, viewport.width - card.width - MARGIN));
  const clampY = (y: number) => Math.max(MARGIN, Math.min(y, viewport.height - card.height - MARGIN));
  const centredX = clampX(target.left + target.width / 2 - card.width / 2);
  const centredY = clampY(target.top + target.height / 2 - card.height / 2);
  const sides: Record<Side, { fits: boolean; at: { left: number; top: number } }> = {
    below: {
      fits: target.top + target.height + gap + card.height <= viewport.height - MARGIN,
      at: { left: centredX, top: target.top + target.height + gap },
    },
    above: {
      fits: target.top - gap - card.height >= MARGIN,
      at: { left: centredX, top: target.top - gap - card.height },
    },
    right: {
      fits: target.left + target.width + gap + card.width <= viewport.width - MARGIN,
      at: { left: target.left + target.width + gap, top: centredY },
    },
    left: {
      fits: target.left - gap - card.width >= MARGIN,
      at: { left: target.left - gap - card.width, top: centredY },
    },
  };
  const side = order.find((each) => sides[each].fits);
  return side ? sides[side].at : { left: centredX, top: clampY(target.top + target.height - card.height - gap * 2) };
}

export function visibleBox(rect: Box, viewport: Box, inset = 4): Box {
  const left = Math.max(rect.left, inset);
  const top = Math.max(rect.top, inset);
  const right = Math.min(rect.left + rect.width, viewport.width - inset);
  const bottom = Math.min(rect.top + rect.height, viewport.height - inset);
  return { left, top, width: right - left, height: bottom - top };
}
