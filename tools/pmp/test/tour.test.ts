import { expect, test } from "vitest";
import { placeCard, visibleBox } from "../app/tour.ts";

const viewport = { left: 0, top: 0, width: 1440, height: 900 };
const card = { width: 320, height: 160 };

test("the card sits below a target when there's room, centred on it", () => {
  expect(placeCard({ left: 300, top: 20, width: 400, height: 40 }, card, viewport)).toEqual({ left: 340, top: 72 });
});

test("the card goes above a target near the bottom", () => {
  expect(placeCard({ left: 300, top: 800, width: 400, height: 60 }, card, viewport)).toEqual({ left: 340, top: 628 });
});

test("a tall target gets the card beside it, and a target filling the screen gets it inside, near its foot", () => {
  expect(placeCard({ left: 1100, top: 0, width: 340, height: 900 }, card, viewport)).toEqual({ left: 768, top: 370 });
  expect(placeCard({ left: 0, top: 0, width: 1440, height: 900 }, card, viewport)).toEqual({ left: 560, top: 716 });
});

test("a card can prefer to sit above its target, and falls back below when there's no room", () => {
  const above = ["above", "below", "right", "left"] as const;
  expect(placeCard({ left: 300, top: 400, width: 200, height: 60 }, card, viewport, 12, above)).toEqual({
    left: 240,
    top: 228,
  });
  expect(placeCard({ left: 300, top: 40, width: 200, height: 60 }, card, viewport, 12, above)).toEqual({
    left: 240,
    top: 112,
  });
});

test("the card never leaves the screen", () => {
  const { left } = placeCard({ left: 1400, top: 20, width: 30, height: 30 }, card, viewport);
  expect(left).toBe(1440 - 320 - 8);
});

test("the highlight stays a little inside the screen, so its whole outline shows", () => {
  const rect = { left: 362, top: 352, width: 1756, height: 1100 };
  expect(visibleBox(rect, viewport)).toEqual({ left: 362, top: 352, width: 1074, height: 544 });
  expect(visibleBox({ left: -20, top: 10, width: 100, height: 50 }, viewport)).toEqual({
    left: 4,
    top: 10,
    width: 76,
    height: 50,
  });
});
