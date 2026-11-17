import type { GraphLink } from "core";
import { expect, test } from "vitest";
import { flow, journeys, ripple, RING, stepsAround } from "../app/layout.ts";

const link = (from: string, kind: string, to: string): GraphLink => ({ from, kind, to, records: ["intended"] });

const links = [
  link("cancel", "triggers", "email"),
  link("cancel", "changes", "capacity"),
  link("capacity", "triggers", "offer"),
  link("offer", "triggers", "offer-email"),
  link("offer", "leads-to", "pay"),
  link("pay", "changes", "capacity"),
];

test("ripple puts each subject on the ring for its distance", () => {
  const layout = ripple(links, "cancel");
  const at = Object.fromEntries(layout.nodes.map((node) => [node.id, node]));
  expect(at.cancel).toMatchObject({ x: 0, y: 0, depth: 0 });
  for (const id of ["email", "capacity", "offer", "offer-email", "pay"]) {
    expect(Math.hypot(at[id]!.x / RING.x, at[id]!.y / RING.y)).toBeCloseTo(at[id]!.depth);
  }
  expect(at["offer-email"]!.depth).toBe(3);
  expect(layout.rings).toEqual([1, 2, 3]);
});

test("ripple survives cycles and draws the link that closes one", () => {
  const layout = ripple(links, "cancel");
  expect(layout.nodes).toHaveLength(6);
  expect(layout.edges).toContainEqual(link("pay", "changes", "capacity"));
});

test("a subject with nothing downstream is alone in the middle", () => {
  expect(ripple(links, "email")).toEqual({ nodes: [{ id: "email", depth: 0, x: 0, y: 0 }], edges: [], rings: [] });
});

test("flow orders an area by its steps and sets effects outside it apart", () => {
  const area = ["checkout", "checkout/choose", "checkout/pay", "checkout/done"];
  const layout = flow(
    [
      link("checkout/choose", "leads-to", "checkout/pay"),
      link("checkout/pay", "leads-to", "checkout/done"),
      link("checkout/pay", "triggers", "email"),
    ],
    area,
    (kind) => kind === "leads-to",
  );
  const at = Object.fromEntries(layout.nodes.map((node) => [node.id, node]));
  expect(at["checkout/choose"]!.depth).toBe(0);
  expect(at["checkout/pay"]!.depth).toBe(1);
  expect(at["checkout/done"]!.depth).toBe(2);
  expect(at.email).toMatchObject({ depth: 3, outside: true });
});

test("a flow is the chain of steps around a subject, wherever they sit in the tree", () => {
  const isStep = (kind: string) => kind === "leads-to";
  const chain = [
    link("platform/signup", "leads-to", "owner/onboarding"),
    link("owner/onboarding", "leads-to", "owner/submit"),
    link("owner/submit", "leads-to", "platform/review"),
    link("owner/submit", "triggers", "notifications/admin"),
    link("platform/takedown", "changes", "storefront/closed"),
  ];
  expect(stepsAround(chain, "owner/submit", isStep).sort()).toEqual([
    "owner/onboarding",
    "owner/submit",
    "platform/review",
    "platform/signup",
  ]);
  expect(stepsAround(chain, "platform/takedown", isStep)).toEqual(["platform/takedown"]);
});

test("journeys are the chains of steps, ordered from where they start", () => {
  const isStep = (kind: string) => kind === "leads-to";
  const found = journeys(
    [
      link("ask", "leads-to", "checkout"),
      link("cart", "leads-to", "checkout"),
      link("browse", "leads-to", "cart"),
      link("checkout", "triggers", "email"),
      link("signup", "leads-to", "onboarding"),
      link("lonely", "triggers", "email"),
    ],
    isStep,
  );
  expect(found).toEqual([
    { start: "browse", steps: ["browse", "ask", "cart", "checkout"] },
    { start: "signup", steps: ["signup", "onboarding"] },
  ]);
});
