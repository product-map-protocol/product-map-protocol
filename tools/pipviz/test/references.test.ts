import { expect, test } from "vitest";
import { reference } from "../app/references.ts";

test("a Figma design link gets an embed of the same node, and a label from the file's name", () => {
  expect(reference("https://www.figma.com/design/abc123/Checkout-flow?node-id=12-345&t=x9")).toEqual({
    url: "https://www.figma.com/design/abc123/Checkout-flow?node-id=12-345&t=x9",
    label: "Figma: Checkout flow",
    embed: "https://embed.figma.com/design/abc123?embed-host=pipviz&node-id=12-345",
  });
});

test("older file links, boards and prototypes embed too, and a link without a node shows the whole file", () => {
  expect(reference("https://figma.com/file/abc123/Checkout")?.embed).toBe(
    "https://embed.figma.com/design/abc123?embed-host=pipviz",
  );
  expect(reference("https://www.figma.com/board/k9/Map?node-id=1-2")?.embed).toBe(
    "https://embed.figma.com/board/k9?embed-host=pipviz&node-id=1-2",
  );
  expect(reference("https://www.figma.com/proto/p1/Flow?node-id=3-4")?.embed).toBe(
    "https://embed.figma.com/proto/p1?embed-host=pipviz&node-id=3-4",
  );
});

test("any other link is shown by its host and path, without an embed", () => {
  expect(reference("https://wordpress.org/documentation/article/post-status/")).toEqual({
    url: "https://wordpress.org/documentation/article/post-status/",
    label: "wordpress.org/documentation/article/post-status",
  });
  expect(reference("https://www.figma.com/community/file/123")).toEqual({
    url: "https://www.figma.com/community/file/123",
    label: "figma.com/community/file/123",
  });
  expect(reference("mailto:design@example.test")).toEqual({
    url: "mailto:design@example.test",
    label: "mailto:design@example.test",
  });
});
