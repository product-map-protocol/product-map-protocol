import { expect, test } from "vitest";
import { embedFor, reference } from "../app/references.ts";

const BOARD = "https://www.figma.com/board/bQ8dbfKW3CwAJz0mNk3Kka/Anatomy-of-an-Agentic-tool?node-id=10-221";

test("a link the oEmbed registry knows names its provider, without asking it anything", () => {
  expect(reference(BOARD)).toEqual({
    url: BOARD,
    label: "Figma: Anatomy of an Agentic tool",
    provider: { name: "Figma", endpoint: "https://www.figma.com/api/oembed" },
  });
  expect(reference("https://www.loom.com/share/0281766fa2d04bb788eaf19e65135184")?.provider?.name).toBe("Loom");
  expect(reference("https://miro.com/app/board/uXjVK123=/")?.provider?.name).toBe("Miro");
});

test("any other link is shown by its host and path, with no provider", () => {
  expect(reference("https://wordpress.org/documentation/article/post-status/")).toEqual({
    url: "https://wordpress.org/documentation/article/post-status/",
    label: "wordpress.org/documentation/article/post-status",
  });
  expect(reference("mailto:design@example.test")).toEqual({
    url: "mailto:design@example.test",
    label: "mailto:design@example.test",
  });
});

const answer = (body: object) => async (request: string) => {
  answer.asked = request;
  return new Response(JSON.stringify(body));
};
answer.asked = "";

test("the embed is the iframe address in the provider's oEmbed answer, never its markup", async () => {
  const html =
    '<iframe style="border: none;" src="https:&#47;&#47;embed.figma.com&#47;board&#47;bQ8&#47;Anatomy?embed-host=oembed&amp;node-id=10-221"></iframe>';
  const embed = await embedFor(reference(BOARD), answer({ type: "rich", title: "Anatomy of an Agentic tool", html }));
  expect(embed).toEqual({
    src: "https://embed.figma.com/board/bQ8/Anatomy?embed-host=oembed&node-id=10-221",
    title: "Anatomy of an Agentic tool",
  });
  expect(answer.asked).toBe(
    `https://www.figma.com/api/oembed?url=${encodeURIComponent(BOARD)}&format=json&maxwidth=800`,
  );
});

test("an answer without an https iframe, or a failed request, gives no embed", async () => {
  const figma = reference(BOARD);
  expect(await embedFor(figma, answer({ type: "rich", html: '<iframe src="http://plain.test/x"></iframe>' }))).toBe(
    undefined,
  );
  expect(await embedFor(figma, answer({ type: "rich", html: "<script>alert(1)</script>" }))).toBe(undefined);
  expect(await embedFor(figma, answer({ type: "photo", url: "https://x.test/a.png" }))).toBe(undefined);
  expect(await embedFor(figma, async () => new Response("nope", { status: 404 }))).toBe(undefined);
  expect(await embedFor(reference("https://example.test/page"), answer({}))).toBe(undefined);
});
