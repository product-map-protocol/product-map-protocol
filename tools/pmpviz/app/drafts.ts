import type { Id, Link, Snapshot, Statement, Subject } from "core";
import { parse, stringify } from "yaml";

export interface DraftStep {
  id: Id;
  intent?: string;
  given?: string[];
  within?: string;
  links: Link[];
}

export interface Draft {
  name: string;
  title: string;
  why?: string;
  specVersion: string;
  steps: DraftStep[];
  removeLinks: Link[];
  notAffected: Link[];
}

type Raw = Record<string, any>;

const RESERVED = new Set(["within", "from"]);
const linkItem = ({ kind, to, within }: Link) => ({ [kind]: to, ...(within && { within }) });
const fromLinkItem = (link: Link) => ({ from: link.from, ...linkItem(link) });

function readLink(from: Id, raw: Raw): Link {
  const [kind, to] = Object.entries(raw).find(([key]) => !RESERVED.has(key))! as [string, string];
  return { from, kind, to, ...(raw.within && { within: raw.within }) };
}

export function parseDraft(name: string, text: string): Draft {
  const raw = (parse(text) ?? {}) as Raw;
  return {
    name,
    title: raw.title ?? name,
    ...(raw.why && { why: raw.why }),
    specVersion: String(raw["spec-version"] ?? ""),
    steps: (raw.steps ?? []).map((step: Raw) => ({
      id: step.id,
      ...(step.intent && { intent: step.intent }),
      ...(step.given && { given: step.given }),
      ...(step.within && { within: step.within }),
      links: (step.links ?? []).map((link: Raw) => readLink(step.id, link)),
    })),
    removeLinks: (raw["remove-links"] ?? []).map((link: Raw) => readLink(link.from, link)),
    notAffected: (raw["not-affected"] ?? []).map((link: Raw) => readLink(link.from, link)),
  };
}

export function draftToYaml(draft: Draft): string {
  return stringify({
    title: draft.title,
    ...(draft.why && { why: draft.why }),
    "spec-version": draft.specVersion,
    steps: draft.steps.map((step) => ({
      id: step.id,
      ...(step.intent && { intent: step.intent }),
      ...(step.given?.length && { given: step.given }),
      ...(step.within && { within: step.within }),
      ...(step.links.length > 0 && { links: step.links.map(linkItem) }),
    })),
    ...(draft.removeLinks.length > 0 && { "remove-links": draft.removeLinks.map(fromLinkItem) }),
    ...(draft.notAffected.length > 0 && { "not-affected": draft.notAffected.map(fromLinkItem) }),
  });
}

export const sameLink = (a: Link, b: Link) => a.from === b.from && a.kind === b.kind && a.to === b.to;

export function statementOf(step: DraftStep): Statement | undefined {
  if (!step.intent) return undefined;
  return {
    text: step.intent,
    ...(step.given?.length && { given: step.given }),
    ...(step.within && { within: step.within }),
  };
}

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
      references: [],
      links: [],
    };
    const statement = statementOf(step);
    if (statement) subject.intent = statement;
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

export function markNotAffected(draft: Draft, link: Link): Draft {
  if (draft.notAffected.some((each) => sameLink(each, link))) return draft;
  return { ...draft, notAffected: [...draft.notAffected, { from: link.from, kind: link.kind, to: link.to }] };
}

export function openFlags<T extends { code: string; link?: Link | undefined }>(draft: Draft, flags: T[]): T[] {
  return flags.filter(
    (flag) =>
      !(
        flag.code === "unlinked-downstream-effect" &&
        flag.link &&
        draft.notAffected.some((each) => sameLink(each, flag.link!))
      ),
  );
}
