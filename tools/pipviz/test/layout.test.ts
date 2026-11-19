import type { GraphLink } from "core";
import { expect, test } from "vitest";
import { context, flow, journeys, NODE, overview, ripple, stepsAround } from "../app/layout.ts";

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
    const ring = layout.rings.find((each) => each.depth === at[id]!.depth)!;
    expect(Math.hypot(at[id]!.x / ring.rx, at[id]!.y / ring.ry)).toBeCloseTo(1);
  }
  expect(at["offer-email"]!.depth).toBe(3);
  expect(layout.rings.map((ring) => ring.depth)).toEqual([1, 2, 3]);
});

test("a crowded ring widens until no two subjects on the map overlap", () => {
  const crowded = [
    ...["a", "b", "c", "d", "e", "f", "g", "h"].map((to) => link("write", "leads-to", to)),
    link("h", "triggers", "h2"),
  ];
  const { nodes, rings } = ripple(crowded, "write");
  for (const [index, one] of nodes.entries()) {
    for (const other of nodes.slice(index + 1)) {
      const apart = Math.abs(one.x - other.x) >= NODE.width || Math.abs(one.y - other.y) >= NODE.height;
      expect(apart, `${one.id} and ${other.id}`).toBe(true);
    }
  }
  expect(rings[1]!.rx).toBeGreaterThan(rings[0]!.rx);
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

const isStep = (kind: string) => kind === "leads-to";
const shop = [
  link("browse", "leads-to", "pay"),
  link("pay", "triggers", "receipt"),
  link("receipt", "changes", "ledger"),
];

test("a step's context is its own journey", () => {
  expect(context(shop, "pay", isStep)).toEqual({ chain: ["pay", "browse"], trail: [] });
});

test("an effect's context is the journey that sets it off, with the links that reach it", () => {
  expect(context(shop, "receipt", isStep)).toEqual({ chain: ["pay", "browse"], trail: ["receipt"] });
  expect(context(shop, "ledger", isStep)).toEqual({ chain: ["pay", "browse"], trail: ["receipt", "ledger"] });
});

test("a part no journey reaches is shown with the parts that set it off", () => {
  const nightly = [...shop, link("payout", "triggers", "payout-email"), link("refund", "triggers", "payout-email")];
  expect(context(nightly, "payout-email", isStep)).toEqual({ chain: ["payout", "refund"], trail: ["payout-email"] });
});

test("a part nothing reaches has no context", () => {
  expect(context(shop, "alone", isStep)).toBeUndefined();
});

test("flow lays the trail out past the journey, one column a link", () => {
  const { chain, trail } = context(shop, "ledger", isStep)!;
  const layout = flow(shop, chain, isStep, trail);
  const at = Object.fromEntries(layout.nodes.map((node) => [node.id, node]));
  expect(at.receipt).toMatchObject({ depth: 2, outside: true });
  expect(at.ledger).toMatchObject({ depth: 3, outside: true });
  expect(layout.edges).toContainEqual(link("receipt", "changes", "ledger"));
});

test("the overview shows every part, one column per area, in the order things happen", () => {
  const ids = ["receipt", "browse", "pay", "ledger"].map((id) => (id === "ledger" ? "books/ledger" : `shop/${id}`));
  const links = [
    link("shop/browse", "leads-to", "shop/pay"),
    link("shop/pay", "triggers", "shop/receipt"),
    link("shop/receipt", "changes", "books/ledger"),
  ];
  const layout = overview(links, ["books", "books/ledger", "shop", ...ids.filter((id) => id.startsWith("shop/"))]);
  const at = Object.fromEntries(layout.nodes.map((node) => [node.id, node]));
  expect(layout.nodes).toHaveLength(6);
  expect(at["shop/browse"]!.x).toBeLessThan(at["books/ledger"]!.x);
  expect(at["shop/browse"]!.x).toBe(at["shop/pay"]!.x);
  expect(layout.edges).toHaveLength(3);
});
