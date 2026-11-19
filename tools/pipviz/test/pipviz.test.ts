import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { run, USAGE, UsageError } from "../src/pipviz.ts";

const EXAMPLE = new URL("../../../examples/timed-tickets/", import.meta.url).pathname;
const AS_OF = ["--as-of", "2026-11-17T12:00:00Z"];

async function pipviz(...argv: string[]) {
  const lines: string[] = [];
  const code = await run(argv, (text) => lines.push(text));
  return { code, out: lines.join("\n") };
}

test("check passes the example", async () => {
  expect(await pipviz("check", "--product", EXAMPLE)).toEqual({ code: 0, out: "No findings." });
});

test("check fails a product with errors", async () => {
  const folder = mkdtempSync(join(tmpdir(), "pipviz-"));
  writeFileSync(join(folder, "product.spec.yaml"), 'spec: "0.1"\nproduct: {id: shop, name: Shop}\nversion: "1"\n');
  const { code, out } = await pipviz("check", "--product", folder);
  expect(code).toBe(1);
  expect(out).toContain("error schema product.spec.yaml: (root): must have required property 'settled-within'");
});

test("states and flags read one build", async () => {
  const states = JSON.parse((await pipviz("states", "--product", EXAMPLE, "--build", "legacy-web", ...AS_OF)).out);
  expect(states.targets["notifications/cancellation-email"]).toBe("bug");
  const flags = JSON.parse((await pipviz("flags", "--product", EXAMPLE, "--build", "rewrite", ...AS_OF)).out);
  expect(flags.map((flag: { code: string }) => flag.code)).toEqual(["unrecorded-link"]);
});

test("describe, search and downstream answer questions about subjects", async () => {
  expect(JSON.parse((await pipviz("describe", "bookings/cancel", "--product", EXAMPLE, ...AS_OF)).out).parent).toBe(
    "bookings",
  );
  expect(JSON.parse((await pipviz("search", "waitlist", "email", "--product", EXAMPLE)).out)[0].id).toBe(
    "notifications/waitlist-email",
  );
  const reached = JSON.parse((await pipviz("downstream", "bookings/cancel", "--product", EXAMPLE)).out);
  expect(reached.map((reach: { to: string; depth: number }) => `${reach.depth} ${reach.to}`)).toContain(
    "3 notifications/waitlist-email",
  );
});

test("diff compares the product with a git ref", async () => {
  const repo = mkdtempSync(join(tmpdir(), "pipviz-repo-"));
  const product = join(repo, "product");
  cpSync(EXAMPLE, product, { recursive: true });
  const git = (...args: string[]) => execFileSync("git", args, { cwd: repo, stdio: "pipe" });
  git("init", "-q");
  git("-c", "user.email=test@example.test", "-c", "user.name=test", "commit", "-q", "--allow-empty", "-m", "empty");
  expect((await pipviz("diff", "HEAD", "--product", product)).out).toBe(
    "HEAD has no copy of this product yet, so there's nothing to compare against.",
  );
  git("add", ".");
  git("-c", "user.email=test@example.test", "-c", "user.name=test", "commit", "-q", "-m", "map");
  const spec = join(product, "checkout.spec.yaml");
  writeFileSync(spec, readFileSync(spec, "utf8").replace("      - leads-to: checkout/confirmation\n", ""));
  const { out } = await pipviz("diff", "HEAD", "--product", product, "--build", "legacy-web");
  expect(out).toContain("info intended-link-removed checkout/pay (checkout/pay leads-to checkout/confirmation)");
});

test("missing arguments print usage", async () => {
  expect((await pipviz()).code).toBe(2);
});

test("--help prints usage, and an unknown option is a usage error", async () => {
  expect(await pipviz("--help")).toEqual({ code: 0, out: USAGE });
  await expect(pipviz("check", "--nope")).rejects.toThrow(UsageError);
  await expect(pipviz("conform")).rejects.toThrow(UsageError);
});

test("requirements prints a draft as a requirements document, and names the drafts when one is missing", async () => {
  const product = join(mkdtempSync(join(tmpdir(), "pipviz-req-")), "product");
  cpSync(EXAMPLE, product, { recursive: true });
  const drafts = join(product, "drafts");
  (await import("node:fs")).mkdirSync(drafts);
  writeFileSync(
    join(drafts, "gift-note.draft.yaml"),
    "title: Gift notes\nspec-version: 1.0.0\nsteps:\n  - id: checkout/gift-note\n    intent: The visitor can add a note for the person the tickets are for.\n",
  );
  const { out } = await pipviz("requirements", "gift-note", "--product", product, "--build", "legacy-web");
  expect(out).toContain("# Requirements: Gift notes");
  expect(out).toContain("### R-checkout/gift-note");
  await expect(pipviz("requirements", "nope", "--product", product)).rejects.toThrow(
    "No draft called nope. Drafts: gift-note.",
  );
});
