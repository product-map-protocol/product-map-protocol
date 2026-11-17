import { expect, test } from "vitest";
import { compareClaims, compareSpecs, load, type ClaimsSet, type Spec } from "../src/index.ts";
import { directorySource } from "../src/node.ts";

const EXAMPLE = new URL("../../../examples/timed-tickets/", import.meta.url).pathname;
const snapshot = await load(directorySource(EXAMPLE));
const spec = snapshot.spec!;

function edit(change: (spec: Spec) => void): Spec {
  const copy = structuredClone(spec);
  change(copy);
  return copy;
}

const summary = (findings: ReturnType<typeof compareSpecs>) =>
  findings.map(({ code, subject, link }) => `${code} ${subject}: ${link?.from} ${link?.kind} ${link?.to}`);

test("a step slotted into a flow is flagged for every effect after it, nearest first", () => {
  const after = edit((next) => {
    next.subjects.get("checkout/choose-slot")!.links = [
      { from: "checkout/choose-slot", kind: "leads-to", to: "checkout/apply-voucher" },
    ];
    next.subjects.set("checkout/apply-voucher", {
      id: "checkout/apply-voucher",
      file: "checkout.spec.yaml",
      intent: { text: "The visitor can take a voucher's value off the total." },
      tags: [],
      tolerances: [],
      sideEffects: [],
      needsIsolation: false,
      retired: false,
      links: [{ from: "checkout/apply-voucher", kind: "leads-to", to: "checkout/pay" }],
    });
  });

  expect(summary(compareSpecs(spec, after))).toEqual([
    "intended-link-removed checkout/choose-slot: checkout/choose-slot leads-to checkout/pay",
    "unlinked-downstream-effect checkout/apply-voucher: checkout/pay triggers notifications/booking-email",
    "unlinked-downstream-effect checkout/apply-voucher: checkout/pay changes slots/capacity",
    "unlinked-downstream-effect checkout/apply-voucher: checkout/pay changes loyalty/points",
    "unlinked-downstream-effect checkout/apply-voucher: slots/capacity triggers waitlist/offer",
    "unlinked-downstream-effect checkout/apply-voucher: waitlist/offer triggers notifications/waitlist-email",
  ]);
});

test("linking to an effect accounts for it", () => {
  const after = edit((next) => {
    next.subjects.get("checkout/pay")!.intent = { text: "The visitor pays the total, less any voucher." };
    next.subjects.get("checkout/pay")!.links.push({ from: "checkout/pay", kind: "changes", to: "waitlist/offer" });
  });
  const raised = summary(compareSpecs(spec, after));
  expect(raised).toContain(
    "unlinked-downstream-effect checkout/pay: waitlist/offer triggers notifications/waitlist-email",
  );
  expect(raised.some((line) => line.includes(": slots/capacity triggers waitlist/offer"))).toBe(false);
});

test("an unchanged spec raises nothing", () => {
  expect(compareSpecs(spec, structuredClone(spec))).toEqual([]);
});

test("a claimed link that disappears is a warning, never a deliberate drop", () => {
  const before = snapshot.builds.get("legacy-web")!.claims!;
  const after: ClaimsSet = structuredClone(before);
  after.subjects.get("checkout/pay")!.links = after.subjects
    .get("checkout/pay")!
    .links!.filter((link) => link.to !== "loyalty/points");
  const removed = compareClaims(spec, before, after).filter((finding) => finding.code === "claimed-link-removed");
  expect(removed).toMatchObject([
    { level: "warning", link: { from: "checkout/pay", kind: "changes", to: "loyalty/points" } },
  ]);
});
