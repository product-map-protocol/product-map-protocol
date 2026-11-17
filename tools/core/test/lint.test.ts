import { expect, test } from "vitest";
import { lint, load, memorySource } from "../src/index.ts";

const ROOT = `spec: "0.1"
product: {id: shop, name: Shop}
version: "1.0.0"
settled-within: 14 days
`;

async function codes(files: Record<string, string>) {
  const snapshot = await load(memorySource(files));
  return [...snapshot.findings, ...lint(snapshot)].map((finding) => finding.code);
}

test("a valid single-file spec has no findings", async () => {
  expect(
    await codes({
      "product.spec.yaml": `${ROOT}subjects:\n  - id: cart\n    intent: A visitor can keep items to buy later.\n`,
    }),
  ).toEqual([]);
});

test.each([
  ["missing-parent", "subjects:\n  - id: cart/empty\n    intent: An empty cart says so.\n"],
  ["undeclared-tag", "subjects:\n  - id: cart\n    intent: A visitor can keep items.\n    tags: [core]\n"],
  [
    "dangling-link",
    "subjects:\n  - id: cart\n    intent: A visitor can keep items.\n    links:\n      - leads-to: checkout\n",
  ],
  [
    "undeclared-link-kind",
    "subjects:\n  - id: cart\n    intent: A visitor can keep items.\n    links:\n      - requires: cart\n",
  ],
  [
    "duplicate-link",
    "subjects:\n  - id: cart\n    intent: A visitor can keep items.\n    links:\n      - leads-to: cart\n      - leads-to: cart\n        within: 1 minute\n",
  ],
  [
    "duplicate-id",
    "subjects:\n  - id: cart\n    intent: A visitor can keep items.\n  - id: cart\n    intent: Again.\n",
  ],
  [
    "placeholder-mismatch",
    "subjects:\n  - id: cart\n    intent:\n      text: A cart holds {count} items.\n      examples:\n        - id: one\n          amount: 1\n",
  ],
])("%s", async (code, body) => {
  expect(await codes({ "product.spec.yaml": ROOT + body })).toContain(code);
});

test("same-as-intent needs an intent", async () => {
  const found = await codes({
    "product.spec.yaml": `${ROOT}subjects:\n  - id: cart\n    intent: A visitor can keep items.\n`,
    "web.claims.yaml": `claims: "0.1"\nbuild: web\nspec-version: "1.0.0"\nsubjects:\n  - id: cart\n    same-as-intent: true\n  - id: wishlist\n    same-as-intent: true\n`,
  });
  expect(found).toEqual(["same-as-intent-without-intent"]);
});

test("spec files must be listed in the root", async () => {
  const found = await codes({
    "product.spec.yaml": `${ROOT}files: [cart.spec.yaml]\n`,
    "cart.spec.yaml": `spec: "0.1"\nsubjects:\n  - id: cart\n    intent: A visitor can keep items.\n`,
    "extra.spec.yaml": `spec: "0.1"\nsubjects:\n  - id: wishlist\n    intent: A visitor can save items.\n`,
  });
  expect(found).toEqual(["unlisted-spec-file"]);
});

test("schema errors are reported per file", async () => {
  expect(await codes({ "product.spec.yaml": `${ROOT}subjects:\n  - id: Cart\n    intent: x\n` })).toContain("schema");
});
