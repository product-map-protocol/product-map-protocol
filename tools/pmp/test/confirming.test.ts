import { load } from "core";
import { directorySource } from "core/node";
import { expect, test } from "vitest";
import { planConfirmation } from "../app/confirming.ts";
import type { Draft } from "../app/drafts.ts";

const snapshot = await load(directorySource(new URL("../../../examples/timed-tickets/", import.meta.url).pathname));

const draft = (overrides: Partial<Omit<Draft, "why">>): Draft => ({
  name: "d",
  title: "d",
  specVersion: "1.0.0",
  steps: [],
  removeLinks: [],
  notAffected: [],
  ...overrides,
});

test("a claimed step the draft links from is confirmed with its claim as the intent", () => {
  const plan = planConfirmation(
    snapshot,
    draft({
      steps: [
        {
          id: "checkout/pay/saved-cards",
          links: [{ from: "checkout/pay/saved-cards", kind: "leads-to", to: "checkout/confirmation" }],
        },
      ],
    }),
    "rewrite",
  );
  expect(plan.adopted).toEqual([
    { id: "checkout/pay/saved-cards", text: "A returning visitor can pay with a card saved on an earlier booking." },
  ]);
  expect(plan.bump).toBe("minor");
});

test("removing an intended link is a major change; a link only the code has is kept and reported", () => {
  const plan = planConfirmation(
    snapshot,
    draft({
      removeLinks: [
        { from: "checkout/pay", kind: "changes", to: "loyalty/points" },
        { from: "checkout/confirmation", kind: "triggers", to: "notifications/booking-email" },
      ],
    }),
    "rewrite",
  );
  expect(plan.bump).toBe("major");
  expect(plan.subjects).toEqual([
    { id: "checkout/pay", removeLinks: [{ from: "checkout/pay", kind: "changes", to: "loyalty/points" }] },
  ]);
  expect(plan.kept).toEqual([{ from: "checkout/confirmation", kind: "triggers", to: "notifications/booking-email" }]);
});

test("a new step without an intent can't be confirmed until it has one", () => {
  const plan = planConfirmation(snapshot, draft({ steps: [{ id: "checkout/gift-note", links: [] }] }), "rewrite");
  expect(plan.needIntent).toEqual(["checkout/gift-note"]);
});
