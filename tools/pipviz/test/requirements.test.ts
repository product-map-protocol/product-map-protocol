import { load } from "core";
import { directorySource } from "core/node";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { editStep, markNotAffected, removeLink, type Draft } from "../app/drafts.ts";
import { requirements } from "../app/requirements.ts";

const snapshot = await load(directorySource(new URL("../../../examples/timed-tickets/", import.meta.url).pathname));

function voucher(): Draft {
  let draft: Draft = {
    name: "voucher",
    title: "Vouchers at checkout",
    why: "Regulars asked to pay with gift vouchers.",
    specVersion: "1.0.0",
    steps: [],
    removeLinks: [],
    notAffected: [],
  };
  draft = editStep(draft, "checkout/apply-voucher", (step) => {
    step.intent = "The visitor can take a voucher's value off the total.";
    step.given = ["The visitor has a valid voucher code."];
    step.within = "5 seconds";
    step.links.push({ from: "checkout/apply-voucher", kind: "leads-to", to: "checkout/pay" });
  });
  draft = editStep(draft, "checkout/choose-slot", (step) =>
    step.links.push({ from: "checkout/choose-slot", kind: "leads-to", to: "checkout/apply-voucher" }),
  );
  return removeLink(draft, { from: "checkout/choose-slot", kind: "leads-to", to: "checkout/pay" });
}

test("each requirement has a stable ID and carries its conditions and time bound", () => {
  const doc = requirements(snapshot, voucher(), "legacy-web");
  expect(doc).toContain("### R-checkout/apply-voucher: Checkout › Apply voucher (new)");
  expect(doc).toContain("- The visitor has a valid voucher code.");
  expect(doc).toContain("Within: 5 seconds");
  expect(doc).toContain("### R-checkout/choose-slot-no-leads-to-checkout/pay");
  expect(doc).toContain("Regulars asked to pay with gift vouchers.");
});

test("undecided effects make it not ready, and are listed for a decision", () => {
  const doc = requirements(snapshot, voucher(), "legacy-web");
  expect(doc).toContain("**Status:** Not ready");
  expect(doc).toContain("Checkout › Apply voucher may affect Notifications › Booking email");
});

test("decided effects move to Won't affect, and a fully decided draft is ready", () => {
  let draft = voucher();
  for (const to of [
    "notifications/booking-email",
    "slots/capacity",
    "loyalty/points",
    "waitlist/offer",
    "notifications/waitlist-email",
  ]) {
    const from =
      to === "waitlist/offer"
        ? "slots/capacity"
        : to === "notifications/waitlist-email"
          ? "waitlist/offer"
          : "checkout/pay";
    const kind = to.startsWith("notifications") || to === "waitlist/offer" ? "triggers" : "changes";
    draft = markNotAffected(draft, { from, kind, to });
  }
  const doc = requirements(snapshot, draft, "legacy-web");
  expect(doc).toContain("- Loyalty › Points: not affected (Checkout › Pay changes Loyalty › Points).");
  expect(doc).toContain("**Status:** Ready to build");
});

test("a new step with no intent is still open, not a requirement", () => {
  const draft = editStep(voucher(), "checkout/gift-note", () => {});
  const doc = requirements(snapshot, draft, "legacy-web");
  expect(doc).toContain("- Checkout › Gift note needs an intent");
  expect(doc).not.toContain("### R-checkout/gift-note");
});

test("the exact definition parses back to the draft's steps", () => {
  const doc = requirements(snapshot, voucher(), "legacy-web");
  const yaml = doc.slice(doc.indexOf("```yaml\n") + 8, doc.lastIndexOf("```"));
  const parsed = parse(yaml);
  expect(parsed.subjects.map((subject: { id: string }) => subject.id)).toEqual([
    "checkout/apply-voucher",
    "checkout/choose-slot",
  ]);
  expect(parsed.subjects[0].intent).toEqual({
    text: "The visitor can take a voucher's value off the total.",
    given: ["The visitor has a valid voucher code."],
    within: "5 seconds",
  });
  expect(parsed["remove-links"]).toEqual([{ from: "checkout/choose-slot", "leads-to": "checkout/pay" }]);
});

test("an undecided effect two changed steps both reach is one decision, listed once", () => {
  const doc = requirements(snapshot, voucher(), "legacy-web");
  const mentions = doc.split("\n").filter((line) => line.includes("may affect Notifications › Booking email"));
  expect(mentions).toHaveLength(1);
});

test("each link a new step makes is an acceptance check", () => {
  const doc = requirements(snapshot, voucher(), "legacy-web");
  expect(doc).toContain("- [ ] Checkout › Apply voucher leads to Checkout › Pay. [check: R-checkout/apply-voucher]");
});

test("a part reached several ways is one Won't affect entry and one check", () => {
  let draft = voucher();
  draft = markNotAffected(draft, { from: "checkout/pay", kind: "changes", to: "slots/capacity" });
  draft = markNotAffected(draft, { from: "bookings/cancel", kind: "changes", to: "slots/capacity" });
  const doc = requirements(snapshot, draft, "legacy-web");
  expect(doc).toContain(
    "- Slots › Capacity: not affected (Checkout › Pay changes Slots › Capacity; Bookings › Cancel changes Slots › Capacity).",
  );
  expect(doc.split("\n").filter((line) => line.includes("[check: unchanged slots/capacity]"))).toHaveLength(1);
});

test("a part the draft links to is never listed as not affected", () => {
  let draft = editStep(voucher(), "checkout/apply-voucher", (step) =>
    step.links.push({ from: "checkout/apply-voucher", kind: "changes", to: "loyalty/points" }),
  );
  draft = markNotAffected(draft, { from: "checkout/pay", kind: "changes", to: "loyalty/points" });
  const doc = requirements(snapshot, draft, "legacy-web");
  expect(doc).not.toContain("Loyalty › Points: not affected");
  expect(doc).not.toContain("[check: unchanged loyalty/points]");
});
