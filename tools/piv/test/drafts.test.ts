import { compareSnapshots, load } from "core";
import { directorySource } from "core/node";
import { expect, test } from "vitest";
import {
  applyDraft,
  draftToYaml,
  editStep,
  markNotAffected,
  openFlags,
  parseDraft,
  removeLink,
  type Draft,
} from "../app/drafts.ts";

const EXAMPLE = new URL("../../../examples/timed-tickets/", import.meta.url).pathname;
const snapshot = await load(directorySource(EXAMPLE));

const empty: Draft = {
  name: "voucher",
  title: "Vouchers at checkout",
  specVersion: "1.0.0",
  steps: [],
  removeLinks: [],
  notAffected: [],
};

function voucherBetweenChooseAndPay(): Draft {
  let draft = editStep(empty, "checkout/apply-voucher", (step) => {
    step.intent = "The visitor can take a voucher's value off the total.";
    step.links.push({ from: "checkout/apply-voucher", kind: "leads-to", to: "checkout/pay" });
  });
  draft = editStep(draft, "checkout/choose-slot", (step) => {
    step.links.push({ from: "checkout/choose-slot", kind: "leads-to", to: "checkout/apply-voucher" });
  });
  return removeLink(draft, { from: "checkout/choose-slot", kind: "leads-to", to: "checkout/pay" });
}

test("a draft survives being written and read back", () => {
  const draft = voucherBetweenChooseAndPay();
  expect(parseDraft("voucher", draftToYaml(draft))).toEqual(draft);
});

test("a step slotted in by a draft is flagged for every effect after it", () => {
  const drafted = applyDraft(snapshot, voucherBetweenChooseAndPay());
  const flags = compareSnapshots(snapshot, drafted, "legacy-web").map(
    ({ code, subject, link }) => `${code} ${subject}: ${link?.from} ${link?.kind} ${link?.to}`,
  );
  expect(flags).toContain("intended-link-removed checkout/choose-slot: checkout/choose-slot leads-to checkout/pay");
  expect(flags).toContain(
    "unlinked-downstream-effect checkout/apply-voucher: checkout/pay triggers notifications/booking-email",
  );
  expect(flags.filter((flag) => flag.startsWith("unlinked-downstream-effect checkout/choose-slot"))).toEqual([]);
});

test("applying a draft leaves the original snapshot untouched", () => {
  applyDraft(snapshot, voucherBetweenChooseAndPay());
  expect(snapshot.spec!.subjects.has("checkout/apply-voucher")).toBe(false);
  expect(snapshot.spec!.subjects.get("checkout/choose-slot")!.links.map((link) => link.to)).toEqual(["checkout/pay"]);
});

test("removing a link the draft added takes it out of the draft instead of recording a removal", () => {
  const draft = removeLink(voucherBetweenChooseAndPay(), {
    from: "checkout/apply-voucher",
    kind: "leads-to",
    to: "checkout/pay",
  });
  expect(draft.steps.find((step) => step.id === "checkout/apply-voucher")!.links).toEqual([]);
  expect(draft.removeLinks).toHaveLength(1);
});

test("why, given, within and not-affected decisions survive being written and read back", () => {
  let draft = editStep(
    { ...voucherBetweenChooseAndPay(), why: "Regulars asked for vouchers." },
    "checkout/apply-voucher",
    (step) => {
      step.given = ["The visitor has a voucher code."];
      step.within = "5 seconds";
    },
  );
  draft = markNotAffected(draft, { from: "checkout/pay", kind: "changes", to: "loyalty/points" });
  expect(parseDraft("voucher", draftToYaml(draft))).toEqual(draft);
  const intent = applyDraft(snapshot, draft).spec!.subjects.get("checkout/apply-voucher")!.intent;
  expect(intent).toEqual({
    text: "The visitor can take a voucher's value off the total.",
    given: ["The visitor has a voucher code."],
    within: "5 seconds",
  });
});

test("an effect marked as not affected is no longer an open flag", () => {
  const draft = markNotAffected(voucherBetweenChooseAndPay(), {
    from: "checkout/pay",
    kind: "triggers",
    to: "notifications/booking-email",
  });
  const flags = compareSnapshots(snapshot, applyDraft(snapshot, draft), "legacy-web");
  expect(openFlags(draft, flags).some((flag) => flag.link?.to === "notifications/booking-email")).toBe(false);
  expect(openFlags(draft, flags).some((flag) => flag.link?.to === "slots/capacity")).toBe(true);
});
