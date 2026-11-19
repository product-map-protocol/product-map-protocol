import { claimedLinks, intendedLinks, kindOf } from "./graph.ts";
import { states } from "./states.ts";
import type { Finding, Id, Link, Snapshot, State, Statement } from "./types.ts";
import { linkKey, parentOf } from "./values.ts";

export function lint(snapshot: Snapshot): Finding[] {
  const { spec } = snapshot;
  const findings: Finding[] = [];
  const add = (code: string, at: Omit<Finding, "code" | "level" | "message">, message: string) =>
    findings.push({ code, level: "error", ...at, message });

  const subjects = new Set<Id>(spec?.subjects.keys());
  for (const build of snapshot.builds.values()) {
    for (const id of build.claims?.subjects.keys() ?? []) subjects.add(id);
  }
  for (const id of subjects) {
    const parent = parentOf(id);
    if (parent && !subjects.has(parent))
      add("missing-parent", { subject: id }, `${parent} must be a subject for ${id} to sit under it.`);
  }

  const links: { link: Link; file: string }[] = [];
  for (const node of [...(spec?.subjects.values() ?? []), ...(spec?.invariants.values() ?? [])]) {
    for (const tag of node.tags) {
      if (!spec!.tags.has(tag))
        add("undeclared-tag", { file: node.file, subject: node.id }, `Tag ${tag} isn't declared.`);
    }
    findings.push(...placeholders(node.id, node.file, node.intent));
    if ("links" in node) links.push(...node.links.map((link) => ({ link, file: node.file })));
  }

  for (const build of snapshot.builds.values()) {
    const claims = [
      ...[...(build.claims?.subjects.values() ?? [])].map((claim) => ({
        claim,
        intent: spec?.subjects.get(claim.id)?.intent,
      })),
      ...[...(build.claims?.invariants.values() ?? [])].map((claim) => ({
        claim,
        intent: spec?.invariants.get(claim.id)?.intent,
      })),
    ];
    for (const { claim, intent } of claims) {
      findings.push(...placeholders(claim.id, claim.file, claim.statement));
      links.push(...(claim.links ?? []).map((link) => ({ link, file: claim.file })));
      if (claim.sameAsIntent && !intent) {
        add(
          "same-as-intent-without-intent",
          { file: claim.file, subject: claim.id },
          `${claim.id} has no intent to be the same as.`,
        );
      }
    }
    for (const report of build.reports) {
      for (const observation of report.results) {
        links.push(...observation.links.map((link) => ({ link, file: report.file })));
        if (observation.evidenceKind && !spec?.invariants.has(observation.target)) {
          add(
            "evidence-kind-not-invariant",
            { file: report.file, subject: observation.target },
            "Only results for invariants have an evidence kind.",
          );
        }
      }
    }
  }

  const listed = new Set<string>();
  for (const { link, file } of links) {
    const at = { file, subject: link.from, link };
    if (!subjects.has(link.to)) add("dangling-link", at, `${link.to} isn't a subject.`);
    if (!kindOf(spec, link.kind))
      add("undeclared-link-kind", at, `${link.kind} is neither a core nor a declared link kind.`);
    const key = `${file} ${linkKey(link)}`;
    if (listed.has(key) && !file.endsWith(".observations.yaml"))
      add("duplicate-link", at, "This link is listed more than once.");
    listed.add(key);
  }
  return findings;
}

function placeholders(id: Id, file: string, statement: Statement | undefined): Finding[] {
  if (!statement?.examples) return [];
  const names = new Set(
    [statement.text, ...(statement.given ?? [])].flatMap((text) =>
      [...text.matchAll(/\{([a-z0-9-]+)\}/g)].map((match) => match[1]!),
    ),
  );
  return statement.examples.flatMap((row) => {
    const columns = new Set(Object.keys(row).filter((key) => key !== "id"));
    const missing = [...names].filter((name) => !columns.has(name));
    const extra = [...columns].filter((name) => !names.has(name));
    if (missing.length === 0 && extra.length === 0) return [];
    return [
      {
        code: "placeholder-mismatch",
        level: "error" as const,
        file,
        subject: `${id}#${row.id}`,
        message: [missing.length && `missing ${missing.join(", ")}`, extra.length && `unused ${extra.join(", ")}`]
          .filter(Boolean)
          .join("; "),
      },
    ];
  });
}

const READING: Partial<Record<State, string>> = {
  improvement: "The build doesn't do it yet: an improvement to build.",
  "stale-claim": "The build does it: the claim is out of date.",
  bug: "The build does something else: a bug.",
  mismatch: "Not checked yet.",
};

export function flags(snapshot: Snapshot, buildId: Id, asOf: number, revision?: string): Finding[] {
  const findings: Finding[] = [];
  for (const { link, mismatched, state } of states(snapshot, buildId, asOf, revision).links) {
    if (mismatched) {
      findings.push({
        code: "link-mismatch",
        level: "warning",
        subject: link.from,
        link,
        message:
          `Intended "${link.from} ${link.kind} ${link.to}", but the build's claim differs. ${READING[state] ?? ""}`.trim(),
      });
    }
  }
  const known = new Set([...intendedLinks(snapshot.spec), ...claimedLinks(snapshot.builds.get(buildId))].map(linkKey));
  for (const report of snapshot.builds.get(buildId)?.reports ?? []) {
    for (const observation of report.results) {
      for (const link of observation.links) {
        if (link.result === "matches" && !known.has(linkKey(link))) {
          known.add(linkKey(link));
          findings.push({
            code: "unrecorded-link",
            level: "warning",
            file: report.file,
            subject: link.from,
            link: { from: link.from, kind: link.kind, to: link.to },
            message: "Seen happening, but nobody intended or claimed it.",
          });
        }
      }
    }
  }
  return findings;
}
