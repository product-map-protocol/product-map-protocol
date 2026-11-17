import { downstream, isEffect, linkGraph } from "./graph.ts";
import { sameStatement } from "./states.ts";
import type { Build, ClaimsSet, Finding, Id, Link, Snapshot, Spec, Statement } from "./types.ts";
import { linkKey } from "./values.ts";

interface Entry {
  statement: Statement | undefined;
  links: Link[];
}

export function compareSnapshots(before: Snapshot, after: Snapshot, build?: Id): Finding[] {
  if (!before.spec || !after.spec) throw new Error("Both snapshots need a root spec file.");
  const findings = compareSpecs(before.spec, after.spec, build ? after.builds.get(build) : undefined);
  const claims = build ? after.builds.get(build)?.claims : undefined;
  if (claims) findings.push(...compareClaims(after.spec, before.builds.get(build!)?.claims, claims));
  return findings;
}

export function compareSpecs(before: Spec, after: Spec, build?: Build): Finding[] {
  const entries = (spec: Spec) =>
    new Map(
      [...spec.subjects.values()]
        .filter((subject) => !subject.retired)
        .map((subject) => [subject.id, { statement: subject.intent, links: subject.links }]),
    );
  const baseline = entries(before);
  for (const id of build?.claims?.subjects.keys() ?? []) {
    if (!baseline.has(id)) baseline.set(id, { statement: undefined, links: [] });
  }
  return compare(
    baseline,
    entries(after),
    linkGraph(before, build),
    linkGraph(after, build),
    after,
    "intended-link-removed",
    "info",
  );
}

export function compareClaims(spec: Spec | undefined, before: ClaimsSet | undefined, after: ClaimsSet): Finding[] {
  const entries = (claims: ClaimsSet | undefined) =>
    new Map(
      [...(claims?.subjects.values() ?? [])].map((claim) => [
        claim.id,
        {
          statement: claim.sameAsIntent ? spec?.subjects.get(claim.id)?.intent : claim.statement,
          links: claim.links ?? [],
        },
      ]),
    );
  const build = (claims: ClaimsSet | undefined): Build => ({ id: after.build, ...(claims && { claims }), reports: [] });
  return compare(
    entries(before),
    entries(after),
    linkGraph(spec, build(before)),
    linkGraph(spec, build(after)),
    spec,
    "claimed-link-removed",
    "warning",
  );
}

function compare(
  before: Map<Id, Entry>,
  after: Map<Id, Entry>,
  graphBefore: Link[],
  graphAfter: Link[],
  spec: Spec | undefined,
  removedCode: string,
  removedLevel: "info" | "warning",
): Finding[] {
  const findings: Finding[] = [];

  for (const [id, old] of before) {
    const now = new Set((after.get(id)?.links ?? []).map(linkKey));
    for (const link of old.links) {
      if (!now.has(linkKey(link)))
        findings.push({ code: removedCode, level: removedLevel, subject: id, link, message: "This link was removed." });
    }
  }

  for (const [id, entry] of after) {
    const old = before.get(id);
    const statementChanged = !old || !sameStatement(old.statement, entry.statement);
    const linksChanged = !old || keys(old.links) !== keys(entry.links);
    if (!statementChanged && !linksChanged) continue;

    const ownTargets = new Set(graphAfter.filter((link) => link.from === id).map((link) => link.to));
    const alreadyReached = statementChanged
      ? new Set<string>()
      : new Set(downstream(graphBefore, id).map((reach) => linkKey(reach.link)));
    const raised = new Set<string>();
    for (const reach of downstream(graphAfter, id)) {
      const { link } = reach;
      const key = linkKey(link);
      if (link.from === id || link.to === id || ownTargets.has(link.to)) continue;
      if (!isEffect(spec, link.kind) || alreadyReached.has(key) || raised.has(key)) continue;
      raised.add(key);
      findings.push({
        code: "unlinked-downstream-effect",
        level: "warning",
        subject: id,
        link: { from: link.from, kind: link.kind, to: link.to },
        path: reach.path.map(({ from, kind, to }) => ({ from, kind, to })),
        message: `${link.to} is ${reach.depth} step${reach.depth === 1 ? "" : "s"} downstream. Link to it if ${id} affects it.`,
      });
    }
  }
  return findings;
}

function keys(links: Link[]): string {
  return links
    .map((link) => `${linkKey(link)} ${link.within ?? ""}`)
    .sort()
    .join("\n");
}
