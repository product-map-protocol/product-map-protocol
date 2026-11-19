// Checks Hacker News from outside, through its public API, signed out. It only reads.
// Run from examples/hacker-news: node verify/run.mjs > reports/live.observations.yaml
const API = "https://hacker-news.firebaseio.com/v0";
const PAGE = 30;

const get = async (path) => {
  const response = await fetch(`${API}/${path}.json`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
};
const items = (ids) => Promise.all(ids.map((id) => get(`item/${id}`)));
const now = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");

const started = now();
const [top, ask, show, jobs] = await Promise.all(["topstories", "askstories", "showstories", "jobstories"].map(get));
const front = (await items(top.slice(0, 3 * PAGE))).filter(Boolean);
const asked = (await items(ask)).filter(Boolean);
const shown = (await items(show)).filter(Boolean);
const advertised = (await items(jobs)).filter(Boolean);

const linked = front.filter((item) => item.type === "story" && item.url);
const otherTitles = asked.filter((item) => !/^Ask HN/i.test(item.title ?? ""));
const textPosts = [...asked, ...shown].filter((item) => item.text && !item.url);
const textWithLinks = textPosts.filter((item) => /<a\s/i.test(item.text));
const notShow = front.filter((item) => item.type === "story" && !/^Show HN/i.test(item.title ?? ""));
const pages = [0, 1, 2].map((page) => front.slice(page * PAGE, (page + 1) * PAGE));
const jobsOnPages = pages.map((page) => page.filter((item) => item.type === "job").length);
const commented = front.filter((item) => item.type === "story" && item.descendants > 0);

const results = [];
// A check whose negative control also passes can't tell the cases apart, so it decides nothing.
const result = (id, checked, holds, evidence, control, controlHolds) => {
  const outcome = !holds ? "does-not-match" : controlHolds ? "inconclusive" : "matches";
  results.push({
    id,
    checked,
    at: now(),
    outcome,
    evidence: controlHolds ? `${evidence} ${control}` : evidence,
    control,
  });
};

result(
  "stories/ask",
  "both",
  asked.length > 0 && asked.every((item) => !item.url),
  `None of the ${asked.length} posts on the Ask list was a link, and ${otherTitles.length} of them weren't titled Ask HN.`,
  `None of the ${linked.length} stories with links on the first three front pages were on the Ask list.`,
  linked.some((item) => ask.includes(item.id)),
);
result(
  "stories/submit/text",
  "intent",
  textWithLinks.length === 0,
  `${textWithLinks.length} of the ${textPosts.length} text posts on the Ask and Show lists had a link in their text.`,
);
result(
  "stories/submit/text",
  "claim",
  textWithLinks.length > 0,
  `${textWithLinks.length} of the ${textPosts.length} text posts on the Ask and Show lists had a link in their text.`,
  `The other ${textPosts.length - textWithLinks.length} had none, so the check tells the two apart.`,
  textWithLinks.length === textPosts.length,
);
result(
  "stories/show",
  "both",
  shown.length > 0 && shown.every((item) => /^Show HN/i.test(item.title ?? "")),
  `All ${shown.length} posts on the Show list were titled Show HN.`,
  `None of the ${notShow.length} other stories on the first three front pages were on the Show list.`,
  notShow.some((item) => show.includes(item.id)),
);
result(
  "jobs/ads",
  "both",
  advertised.length > 0 && advertised.every((item) => item.type === "job" && !item.kids && !item.descendants),
  `None of the ${advertised.length} open job ads had comments or a comment count.`,
  `${commented.length} stories on the first three front pages had comments, so the check sees them where they are.`,
  commented.length === 0,
);
result(
  "jobs/one-at-a-time",
  "both",
  jobsOnPages.every((count) => count <= 1) && front[0]?.type !== "job",
  `Job ads on the first three front pages: ${jobsOnPages.join(", ")}. The top story wasn't one.`,
  `${advertised.length} job ads were open at the time, so the front pages could have shown more than one.`,
  advertised.length <= 1,
);

const folded = (text, indent) => {
  const lines = [""];
  for (const word of text.split(" ")) {
    const line = lines.at(-1);
    if (line && line.length + word.length + 1 > 72) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return [">-", ...lines.map((line) => `${" ".repeat(indent)}${line}`)].join("\n");
};
const lines = [
  'observations: "0.1"',
  "build: live",
  'spec-version: "1.0.0"',
  "verifier:",
  "  agent: verify/run.mjs",
  "  configuration: Signed out, through the public API at hacker-news.firebaseio.com/v0, reading only",
  "selection: stories/ask, stories/submit/text, stories/show, jobs/ads and jobs/one-at-a-time",
  `started: ${started}`,
  `finished: ${now()}`,
  "results:",
];
for (const { id, checked, at, outcome, evidence, control } of results) {
  lines.push(`  - id: ${id}`, `    checked: ${checked}`, `    at: ${at}`);
  lines.push(`    result: ${outcome}`, "    evidence:", `      - text: ${folded(evidence, 10)}`);
  if (outcome === "matches") {
    lines.push(
      "    negative-control:",
      "      result: does-not-match",
      "      evidence:",
      `        - text: ${folded(control, 12)}`,
    );
  }
}
console.log(lines.join("\n"));
