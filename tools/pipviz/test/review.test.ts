import { readFileSync } from "node:fs";
import { load } from "core";
import { directorySource } from "core/node";
import { expect, test } from "vitest";
import { draftToYaml, parseDraft } from "../app/drafts.ts";
import { draftProblems, reviewDraft, touched } from "../app/review.ts";

const FOLDER = new URL("../../../examples/wordpress/", import.meta.url).pathname;
const snapshot = await load(directorySource(FOLDER));
const NAME = "run-scheduled-work-on-time";
const text = readFileSync(`${FOLDER}drafts/${NAME}.draft.yaml`, "utf8");
const draft = parseDraft(NAME, text);

test("a draft with every effect decided is ready, and lists what it newly reaches", () => {
  const review = reviewDraft(snapshot, draft, "7-1-4");
  expect(review.flags).toEqual([]);
  expect(review.blockers).toEqual([]);
  expect(review.ready).toBe(true);
  const pings = review.reached.find((each) => each.id === "posts/pings");
  expect(pings?.depth).toBe(2);
  expect(pings?.path.map((link) => link.from)).toEqual(["site/server-timer", "posts/publish"]);
  expect(review.reached.some((each) => each.id === "site/server-timer")).toBe(false);
});

test("subjects reached before the change aren't listed as newly reached", () => {
  const review = reviewDraft(snapshot, { ...draft, steps: [{ id: "posts/schedule", links: [] }] }, "7-1-4");
  expect(review.reached).toEqual([]);
});

test("open effects block confirming, and say how many", () => {
  const review = reviewDraft(snapshot, { ...draft, notAffected: [] }, "7-1-4");
  expect(review.ready).toBe(false);
  expect(review.flags.length).toBeGreaterThan(0);
  expect(review.blockers[0]).toContain(`${review.flags.length} effects further on`);
});

test("a draft made against another spec version is stale", () => {
  const review = reviewDraft(snapshot, { ...draft, specVersion: "0.0.1" }, "7-1-4");
  expect(review.stale).toBe(true);
  expect(review.blockers.some((blocker) => blocker.includes("0.0.1"))).toBe(true);
});

test("a link to a subject that doesn't exist makes the drafted product invalid", () => {
  const broken = {
    ...draft,
    steps: [
      {
        id: "site/server-timer",
        intent: "Runs.",
        links: [{ from: "site/server-timer", kind: "triggers", to: "nowhere/at-all" }],
      },
    ],
  };
  const review = reviewDraft(snapshot, broken, "7-1-4");
  expect(review.invalid.length).toBeGreaterThan(0);
  expect(review.ready).toBe(false);
});

test("a new step with no intent and no claim blocks confirming", () => {
  const review = reviewDraft(
    snapshot,
    { ...draft, steps: [{ id: "site/new-thing", links: [] }], notAffected: [] },
    "7-1-4",
  );
  expect(review.plan.needIntent).toEqual(["site/new-thing"]);
  expect(review.blockers.some((blocker) => blocker.includes("site/new-thing"))).toBe(true);
});

test("the draft file is checked against its schema", () => {
  expect(draftProblems(text)).toEqual([]);
  expect(draftProblems(draftToYaml(draft))).toEqual([]);
  expect(draftProblems(`${text}\nbogus: 1\n`)).toEqual(["(root): unknown key 'bogus'"]);
  expect(draftProblems("title: x\nspec-version: 1.0.0\nsteps:\n  - id: Bad ID\n")).toHaveLength(1);
});

test("touched lists the steps, what they link to, and what was decided not affected", () => {
  const ids = touched(draft);
  expect(ids).toEqual([...new Set(ids)].sort());
  expect(ids).toContain("site/server-timer");
  expect(ids).toContain("trash/empty");
  expect(ids).toContain("posts/pings");
});
