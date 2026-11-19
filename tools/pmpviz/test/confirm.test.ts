import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load } from "core";
import { directorySource } from "core/node";
import { expect, test } from "vitest";
import { confirm } from "../src/confirm.ts";

const EXAMPLE = new URL("../../../examples/timed-tickets/", import.meta.url).pathname;

function copy(): string {
  const folder = join(mkdtempSync(join(tmpdir(), "pmpviz-confirm-")), "product");
  cpSync(EXAMPLE, folder, { recursive: true });
  return folder;
}

test("a confirmed new step goes into the file of its nearest parent, and the version goes up a minor", async () => {
  const product = copy();
  await confirm(product, {
    subjects: [
      {
        id: "checkout/apply-voucher",
        intent: "The visitor can take a voucher's value off the total.",
        links: [{ from: "checkout/apply-voucher", kind: "leads-to", to: "checkout/pay" }],
      },
      {
        id: "checkout/choose-slot",
        links: [{ from: "checkout/choose-slot", kind: "leads-to", to: "checkout/apply-voucher" }],
      },
    ],
    bump: "minor",
  });
  const snapshot = await load(directorySource(product));
  expect(snapshot.spec!.version).toBe("1.1.0");
  expect(snapshot.spec!.subjects.get("checkout/apply-voucher")!.file).toBe("checkout.spec.yaml");
  expect(snapshot.spec!.subjects.get("checkout/choose-slot")!.links.map((link) => link.to)).toEqual([
    "checkout/pay",
    "checkout/apply-voucher",
  ]);
});

test("removing an intended link takes it out, and the version goes up a major", async () => {
  const product = copy();
  await confirm(product, {
    subjects: [{ id: "checkout/pay", removeLinks: [{ from: "checkout/pay", kind: "changes", to: "loyalty/points" }] }],
    bump: "major",
  });
  const snapshot = await load(directorySource(product));
  expect(snapshot.spec!.version).toBe("2.0.0");
  expect(snapshot.spec!.subjects.get("checkout/pay")!.links.map((link) => link.to)).not.toContain("loyalty/points");
});

test("comments and layout elsewhere in the file survive", async () => {
  const product = copy();
  const path = join(product, "product.spec.yaml");
  const before = readFileSync(path, "utf8").replace(
    "settled-within: 14 days",
    "settled-within: 14 days # agreed with the team",
  );
  (await import("node:fs")).writeFileSync(path, before);
  await confirm(product, {
    subjects: [{ id: "checkout", intent: "A visitor can buy tickets for a chosen slot." }],
    bump: "minor",
  });
  expect(readFileSync(path, "utf8")).toContain("settled-within: 14 days # agreed with the team");
});

test("a confirmation that would break the product is rolled back", async () => {
  const product = copy();
  const spec = readFileSync(join(product, "checkout.spec.yaml"), "utf8");
  await expect(
    confirm(product, {
      subjects: [{ id: "checkout/pay", links: [{ from: "checkout/pay", kind: "leads-to", to: "nowhere/at-all" }] }],
      bump: "minor",
    }),
  ).rejects.toThrow("Confirming would make the product invalid");
  expect(readFileSync(join(product, "checkout.spec.yaml"), "utf8")).toBe(spec);
});
