import { expect, test } from "vitest";
import type { Draft } from "../app/drafts.ts";
import { draftProgress } from "../app/progress.ts";

const empty: Draft = {
  name: "timer",
  title: "Timer",
  specVersion: "1.0.0",
  steps: [],
  removeLinks: [],
  notAffected: [],
};
const changed: Draft = {
  ...empty,
  steps: [{ id: "site/server-timer", intent: "A timer runs scheduled work.", links: [] }],
  removeLinks: [{ from: "posts/publish", kind: "triggers", to: "posts/pings" }],
};

test("a draft with no change starts at making the change", () => {
  const progress = draftProgress(empty, 0, false);
  expect(progress.current).toBe("change");
  expect(progress.done).toEqual({ change: false, decide: false, confirm: false });
});

test("a change with open effects moves on to deciding them, and counts each part it changed once", () => {
  const progress = draftProgress(changed, 3, false);
  expect(progress.changed).toBe(2);
  expect(progress.current).toBe("decide");
  expect(progress.done).toEqual({ change: true, decide: false, confirm: false });
});

test("once every effect is decided, the draft is at confirming", () => {
  const progress = draftProgress(changed, 0, true);
  expect(progress.current).toBe("confirm");
  expect(progress.done.decide).toBe(true);
});
