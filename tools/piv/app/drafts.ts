import type { Id, Link, Snapshot, Statement, Subject } from "core";
import { parse, stringify } from "yaml";

export interface DraftStep {
  id: Id;
  intent?: string;
  links: Link[];
}

export interface Draft {
  name: string;
  title: string;
  specVersion: string;
  steps: DraftStep[];
  removeLinks: Link[];
}

type Raw = Record<string, any>;

const linkItem = ({ kind, to, within }: Link) => ({ [kind]: to, ...(within && { within }) });

function readLink(from: Id, raw: Raw): Link {
  const [kind, to] = Object.entries(raw).find(([key]) => key !== "within" && key !== "from")! as [string, string];
  return { from, kind, to, ...(raw.within && { within: raw.within }) };
}

export function parseDraft(name: string, text: string): Draft {
  const raw = (parse(text) ?? {}) as Raw;
  return {
    name,
    title: raw.title ?? name,
    specVersion: String(raw["spec-version"] ?? ""),
    steps: (raw.steps ?? []).map((step: Raw) => ({
      id: step.id,
      ...(step.intent && { intent: step.intent }),
      links: (step.links ?? []).map((link: Raw) => readLink(step.id, link)),
    })),
    removeLinks: (raw["remove-links"] ?? []).map((link: Raw) => readLink(link.from, link)),
  };
}

export function draftToYaml(draft: Draft): string {
  return stringify({
    title: draft.title,
    "spec-version": draft.specVersion,
    steps: draft.steps.map((step) => ({
      id: step.id,
      ...(step.intent && { intent: step.intent }),
      ...(step.links.length > 0 && { links: step.links.map(linkItem) }),
    })),
    ...(draft.removeLinks.length > 0 && {
      "remove-links": draft.removeLinks.map((link) => ({ from: link.from, ...linkItem(link) })),
    }),
  });
}

const sameLink = (a: Link, b: Link) => a.from === b.from && a.kind === b.kind && a.to === b.to;

export function applyDraft(snapshot: Snapshot, draft: Draft): Snapshot {
  const next = structuredClone(snapshot);
  const spec = next.spec;
  if (!spec) return next;
  for (const step of draft.steps) {
    const existing = spec.subjects.get(step.id);
    const subject: Subject = existing ?? {
      id: step.id,
      file: "drafts",
      tags: [],
      tolerances: [],
      sideEffects: [],
      needsIsolation: false,
      retired: false,
      links: [],
    };
    if (step.intent) subject.intent = { text: step.intent } satisfies Statement;
    for (const link of step.links) {
      if (!subject.links.some((each) => sameLink(each, link))) subject.links.push(link);
    }
    spec.subjects.set(step.id, subject);
  }
  for (const removed of draft.removeLinks) {
    const subject = spec.subjects.get(removed.from);
    if (subject) subject.links = subject.links.filter((link) => !sameLink(link, removed));
  }
  return next;
}

export function editStep(draft: Draft, id: Id, change: (step: DraftStep) => void): Draft {
  const steps = draft.steps.map((step) => ({ ...step, links: [...step.links] }));
  let step = steps.find((each) => each.id === id);
  if (!step) {
    step = { id, links: [] };
    steps.push(step);
  }
  change(step);
  return { ...draft, steps };
}

export function removeLink(draft: Draft, link: Link): Draft {
  const steps = draft.steps.map((step) => ({ ...step, links: step.links.filter((each) => !sameLink(each, link)) }));
  const drafted = draft.steps.some((step) => step.links.some((each) => sameLink(each, link)));
  return drafted ? { ...draft, steps } : { ...draft, removeLinks: [...draft.removeLinks, link] };
}
