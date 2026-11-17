import type { Id, Link, Snapshot } from "core";
import type { ConfirmedSubject } from "../src/confirm.ts";
import { statementOf, type Draft } from "./drafts.ts";

export interface Plan {
  subjects: ConfirmedSubject[];
  bump: "minor" | "major";
  adopted: { id: Id; text: string }[];
  kept: Link[];
  needIntent: Id[];
}

const sameLink = (a: Link, b: Link) => a.from === b.from && a.kind === b.kind && a.to === b.to;

export function planConfirmation(snapshot: Snapshot, draft: Draft, build: Id | undefined): Plan {
  const spec = snapshot.spec!;
  const claims = build ? snapshot.builds.get(build)?.claims : undefined;
  const subjects = new Map<Id, ConfirmedSubject>();
  const adopted: Plan["adopted"] = [];
  const needIntent: Id[] = [];
  let major = false;

  for (const step of draft.steps) {
    const existing = spec.subjects.get(step.id);
    let intent = statementOf(step);
    if (existing?.intent && intent && intent.text !== existing.intent.text) major = true;
    if (!existing && !intent) {
      const claimed = claims?.subjects.get(step.id)?.statement?.text;
      if (claimed) {
        intent = { text: claimed };
        adopted.push({ id: step.id, text: claimed });
      }
    }
    if (!existing && !intent) needIntent.push(step.id);
    subjects.set(step.id, {
      id: step.id,
      ...(intent && { intent }),
      ...(step.links.length > 0 && { links: step.links }),
    });
  }

  const kept: Link[] = [];
  for (const link of draft.removeLinks) {
    if (!spec.subjects.get(link.from)?.links.some((each) => sameLink(each, link))) {
      kept.push(link);
      continue;
    }
    major = true;
    const entry = subjects.get(link.from) ?? { id: link.from };
    entry.removeLinks = [...(entry.removeLinks ?? []), link];
    subjects.set(link.from, entry);
  }
  return { subjects: [...subjects.values()], bump: major ? "major" : "minor", adopted, kept, needIntent };
}
