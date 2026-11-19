import { expect, test } from "vitest";
import {
  compareClaims,
  compareSnapshots,
  compareSpecs,
  load,
  memorySource,
  type ClaimsSet,
  type Spec,
} from "../src/index.ts";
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
      references: [],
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

test("a spec change is checked against the build's claimed links when the spec has none", async () => {
  const root = `spec: "0.1"\nproduct: {id: shop, name: Shop}\nversion: "1.0.0"\nsettled-within: 14 days\n`;
  const claims = `claims: "0.1"\nbuild: web\nspec-version: "1.0.0"\nsubjects:
  - id: cart
    claim: A visitor keeps items to buy later.
    links: [{leads-to: pay}]
  - id: pay
    claim: The visitor pays for the cart.
    links: [{triggers: receipt}]
  - id: receipt
    claim: A receipt is emailed after paying.
    links: []
`;
  const planned = `${root}subjects:
  - id: wrap
    intent: The visitor can ask for gift wrapping before paying.
    links: [{leads-to: pay}]
`;
  const before = await load(memorySource({ "product.spec.yaml": root, "web.claims.yaml": claims }));
  const after = await load(memorySource({ "product.spec.yaml": planned, "web.claims.yaml": claims }));
  expect(summary(compareSnapshots(before, after, "web"))).toEqual([
    "unlinked-downstream-effect wrap: pay triggers receipt",
  ]);
  expect(compareSnapshots(before, after)).toEqual([]);
});

test("adding only links to a subject the build already claims flags only what the links newly reach", async () => {
  const root = `spec: "0.1"\nproduct: {id: shop, name: Shop}\nversion: "1.0.0"\nsettled-within: 14 days\n`;
  const claims = `claims: "0.1"\nbuild: web\nspec-version: "1.0.0"\nsubjects:
  - id: order
    claim: The customer sees their order.
    links: [{leads-to: pay}]
  - id: pay
    claim: The customer pays.
    links: [{triggers: receipt}]
  - id: receipt
    claim: A receipt is emailed.
    links: []
  - id: review
    claim: The customer can review the order.
    links: [{triggers: thanks}]
  - id: thanks
    claim: The owner is told about the review.
    links: []
`;
  const before = await load(memorySource({ "product.spec.yaml": root, "web.claims.yaml": claims }));
  const after = structuredClone(before);
  after.spec!.subjects.set("order", {
    id: "order",
    file: "draft",
    tags: [],
    tolerances: [],
    sideEffects: [],
    needsIsolation: false,
    retired: false,
    references: [],
    links: [{ from: "order", kind: "leads-to", to: "review" }],
  });
  expect(summary(compareSnapshots(before, after, "web"))).toEqual([
    "unlinked-downstream-effect order: review triggers thanks",
  ]);
});
