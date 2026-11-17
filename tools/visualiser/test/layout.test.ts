import type { GraphLink } from "core";
import { expect, test } from "vitest";
import { flow, ripple, RING } from "../src/layout.ts";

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
