import { expect, test } from "vitest";
import { byFolder, undescribedFiles } from "../app/coverage.ts";

test("a file is described when a source names it, names it without its extension, or names a folder it's in", () => {
  const files = [
    "src/routes/checkout/index.tsx",
    "src/services/orders.ts",
    "src/services/cycles.ts",
    "src/jobs/review-ask.ts",
    "src/routes/owner/orders/index.tsx",
    "src/styles/app.css",
  ];
  const sources = ["src/routes/checkout", "src/services/orders.ts", "src/jobs/review-ask", "src/routes/owner/orders"];
  expect(undescribedFiles(files, sources)).toEqual(["src/services/cycles.ts", "src/styles/app.css"]);
});

test("a folder name doesn't cover a sibling that only shares its prefix", () => {
  expect(undescribedFiles(["src/routes/order-extra.ts"], ["src/routes/order"])).toEqual(["src/routes/order-extra.ts"]);
});

test("undescribed files are grouped by folder, largest first", () => {
  expect(byFolder(["a/x.ts", "b/y.ts", "b/z.ts"])).toEqual([
    ["b", ["b/y.ts", "b/z.ts"]],
    ["a", ["a/x.ts"]],
  ]);
});
