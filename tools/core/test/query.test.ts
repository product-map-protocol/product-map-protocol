import { expect, test } from "vitest";
import { describe as describeSubject, load, search } from "../src/index.ts";
import { directorySource } from "../src/node.ts";

const snapshot = await load(directorySource(new URL("../../../examples/timed-tickets/", import.meta.url).pathname));
const asOf = Date.parse("2026-11-17T12:00:00Z");

test("describe shows a subject's place, records, links and states", () => {
  const view = describeSubject(snapshot, "bookings/cancel", asOf, "legacy-web")!;
  expect(view.parent).toBe("bookings");
  expect(view.claims.map((claim) => claim.build)).toEqual(["legacy-web"]);
  expect(view.linksOut.find((link) => link.to === "loyalty/points")?.records).toEqual(["intended"]);
  expect(view.linksOut.find((link) => link.to === "slots/capacity")?.records).toEqual(["intended", "claimed"]);
  expect(view.states).toEqual([
    { build: "legacy-web", target: "bookings/cancel", state: "settled" },
    { build: "rewrite", target: "bookings/cancel", state: "wanted-not-built" },
  ]);
});

test("describe finds claims-only subjects and rows", () => {
  expect(describeSubject(snapshot, "checkout/pay/saved-cards", asOf)?.claims[0]?.build).toBe("rewrite");
  expect(describeSubject(snapshot, "payments/refund", asOf)?.states.map((entry) => entry.target)).toContain(
    "payments/refund#card",
  );
  expect(describeSubject(snapshot, "nowhere", asOf)).toBeUndefined();
});

test("describe lists a subject's references, and an empty list when there are none", async () => {
  const wordpress = await load(directorySource(new URL("../../../examples/wordpress/", import.meta.url).pathname));
  expect(describeSubject(wordpress, "posts/schedule", asOf)?.references).toEqual([
    "https://wordpress.org/documentation/article/post-status/",
  ]);
  expect(describeSubject(snapshot, "bookings/cancel", asOf)?.references).toEqual([]);
});

test("search matches every word across IDs and statements, IDs first", () => {
  expect(search(snapshot, "email").map((match) => match.id)).toEqual([
    "notifications/booking-email",
    "notifications/cancellation-email",
    "notifications/waitlist-email",
    "notifications",
  ]);
  expect(search(snapshot, "refund card").map((match) => match.id)).toEqual(["payments/refund"]);
});
