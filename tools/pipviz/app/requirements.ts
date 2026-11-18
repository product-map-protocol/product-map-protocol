import { compareSnapshots, type Id, type Link, type Snapshot } from "core";
import { stringify } from "yaml";
import { applyDraft, openFlags, statementOf, type Draft } from "./drafts.ts";
import { fullTitle } from "./model.ts";

const PHRASE: Record<string, string> = { "leads-to": "leads to", triggers: "triggers", changes: "changes" };
const phrase = (kind: string) => PHRASE[kind] ?? kind;
const describeLink = (link: Link) =>
  `${fullTitle(link.from)} ${phrase(link.kind)} ${fullTitle(link.to)}${link.within ? ` within ${link.within}` : ""}`;

interface Requirement {
  id: string;
  heading: string;
  lines: string[];
  check: string;
  links: Link[];
}

export function requirements(snapshot: Snapshot, draft: Draft, build: Id | undefined): string {
  const spec = snapshot.spec!;
  const drafted = applyDraft(snapshot, draft);
  const flags = compareSnapshots(snapshot, drafted, build);
  const open = [
    ...new Map(
      openFlags(draft, flags)
        .filter((flag) => flag.code === "unlinked-downstream-effect" && flag.link)
        .sort((a, b) => (a.path?.length ?? 0) - (b.path?.length ?? 0))
        .reverse()
        .map((flag) => [`${flag.link!.from} ${flag.link!.kind} ${flag.link!.to}`, flag]),
    ).values(),
  ].reverse();
  const needIntent = draft.steps.filter(
    (step) => !step.intent && !spec.subjects.get(step.id)?.intent && !claimed(snapshot, step.id),
  );

  const found: Requirement[] = [];
  for (const step of draft.steps) {
    const statement = statementOf(step) ?? drafted.spec?.subjects.get(step.id)?.intent;
    const isNew = !spec.subjects.has(step.id) && !claimed(snapshot, step.id);
    if (step.intent && statement) {
      const lines = [statement.text];
      if (statement.given?.length) lines.push("", "Given:", ...statement.given.map((given) => `- ${given}`));
      if (statement.within) lines.push("", `Within: ${statement.within}`);
      if (step.links.length)
        lines.push("", "Leads to and sets off:", ...step.links.map((link) => `- ${describeLink(link)}`));
      found.push({
        id: `R-${step.id}`,
        heading: `${fullTitle(step.id)}${isNew ? " (new)" : " (changed)"}`,
        lines,
        check: statement.text,
        links: step.links,
      });
    } else if (step.links.length) {
      for (const link of step.links) {
        found.push({
          id: `R-${step.id}-${link.kind}-${link.to}`,
          heading: `${fullTitle(step.id)} (changed)`,
          lines: [`${describeLink(link)}.`],
          check: `${describeLink(link)}.`,
          links: [],
        });
      }
    }
  }
  for (const link of draft.removeLinks) {
    found.push({
      id: `R-${link.from}-no-${link.kind}-${link.to}`,
      heading: `${fullTitle(link.from)} (changed)`,
      lines: [`${fullTitle(link.from)} no longer ${phrase(link.kind)} ${fullTitle(link.to)}.`],
      check: `${fullTitle(link.from)} no longer ${phrase(link.kind)} ${fullTitle(link.to)}.`,
      links: [],
    });
  }

  const linked = new Set(draft.steps.flatMap((step) => step.links.map((link) => link.to)));
  const unaffected = new Map<Id, Link[]>();
  for (const link of draft.notAffected) {
    if (!linked.has(link.to)) unaffected.set(link.to, [...(unaffected.get(link.to) ?? []), link]);
  }
  const ready = open.length === 0 && needIntent.length === 0;
  const out: string[] = [];
  out.push(
    `# Requirements: ${draft.title}`,
    "",
    `- **Product:** ${spec.product.name} (\`${spec.product.id}\`), spec version ${spec.version}`,
    `- **Draft:** \`${draft.name}\`${build ? `, against build \`${build}\`` : ""}`,
    `- **Status:** ${ready ? "Ready to build" : "Not ready: see Still open"}`,
    "",
    "## How to use this",
    "",
    "Build what Requirements says, in whatever way suits the codebase; nothing here names a technology. Don't change anything listed under Won't affect. Each requirement has an ID; refer to it in commits, tests and the pull request. When it's built, update the product map's claims for every step listed here, and run `pipviz diff` to check nothing further on was missed. Never write or confirm intents: those are the product owner's.",
    "",
    "## What and why",
    "",
    draft.why ?? "_No reason written yet._",
    "",
    "## Requirements",
    "",
  );
  if (found.length === 0) out.push("_None yet._", "");
  for (const requirement of found)
    out.push(`### ${requirement.id}: ${requirement.heading}`, "", ...requirement.lines, "");

  out.push("## Won't affect", "");
  if (unaffected.size === 0) out.push("_Nothing decided yet._", "");
  for (const [to, links] of unaffected)
    out.push(`- ${fullTitle(to)}: not affected (${links.map(describeLink).join("; ")}).`);
  if (unaffected.size) out.push("");

  out.push("## Still open", "");
  if (ready) out.push("_Nothing. Every effect further on has been decided._", "");
  for (const step of needIntent)
    out.push(`- ${fullTitle(step.id)} needs an intent: what happens, in one checkable sentence.`);
  for (const flag of open) {
    out.push(
      `- ${fullTitle(flag.subject ?? flag.link!.from)} may affect ${fullTitle(flag.link!.to)} (${describeLink(flag.link!)}, ${flag.path?.length ?? "?"} steps on). Decide: link it, or mark it as not affected.`,
    );
  }
  if (!ready) out.push("");

  out.push("## Acceptance", "");
  for (const requirement of found) {
    out.push(`- [ ] ${requirement.check} [check: ${requirement.id}]`);
    for (const link of requirement.links) out.push(`- [ ] ${describeLink(link)}. [check: ${requirement.id}]`);
  }
  for (const to of unaffected.keys())
    out.push(`- [ ] ${fullTitle(to)} behaves exactly as before. [check: unchanged ${to}]`);
  out.push(
    "",
    "## Exact definition",
    "",
    "In the Product Intents Protocol's spec format, for checking with `pipviz`:",
    "",
    "```yaml",
    definition(draft).trimEnd(),
    "```",
    "",
  );
  return out.join("\n");
}

function claimed(snapshot: Snapshot, id: Id): boolean {
  return [...snapshot.builds.values()].some((build) => build.claims?.subjects.has(id));
}

export function definition(draft: Draft): string {
  const item = ({ kind, to, within }: Link) => ({ [kind]: to, ...(within && { within }) });
  return stringify({
    subjects: draft.steps.map((step) => {
      const statement = statementOf(step);
      return {
        id: step.id,
        ...(statement && { intent: statement.given || statement.within ? statement : statement.text }),
        ...(step.links.length > 0 && { links: step.links.map(item) }),
      };
    }),
    ...(draft.removeLinks.length > 0 && {
      "remove-links": draft.removeLinks.map((link) => ({ from: link.from, ...item(link) })),
    }),
    ...(draft.notAffected.length > 0 && {
      "not-affected": draft.notAffected.map((link) => ({ from: link.from, ...item(link) })),
    }),
  });
}
