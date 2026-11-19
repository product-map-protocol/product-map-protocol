import type { Draft } from "./drafts.ts";

export type Stage = "change" | "decide" | "confirm";

export const STAGES: Stage[] = ["change", "decide", "confirm"];

export interface Progress {
  changed: number;
  open: number;
  ready: boolean;
  current: Stage;
  done: Record<Stage, boolean>;
}

export function draftProgress(draft: Draft, open: number, ready: boolean): Progress {
  const changed = new Set([...draft.steps.map((step) => step.id), ...draft.removeLinks.map((link) => link.from)]).size;
  const done = { change: changed > 0, decide: changed > 0 && open === 0, confirm: false };
  const current = !done.change ? "change" : !done.decide ? "decide" : "confirm";
  return { changed, open, ready, current, done };
}
