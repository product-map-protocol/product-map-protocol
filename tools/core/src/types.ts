export type Id = string;
export type Kind = string;

export type Result = "matches" | "does-not-match" | "inconclusive" | "unstable";
export type Checked = "intent" | "claim" | "both";

export type State =
  "settled" | "unverified" | "improvement" | "stale-claim" | "bug" | "mismatch" | "wanted-not-built" | "unconstrained";

export type Level = "error" | "warning" | "info";

export type Row = { id: Id } & Record<string, string | number | boolean>;

export interface Statement {
  text: string;
  given?: string[];
  within?: string;
  examples?: Row[];
}

export interface Link {
  from: Id;
  kind: Kind;
  to: Id;
  within?: string;
}

export interface LinkKind {
  meaning: string;
  effect: boolean;
}

export interface Subject {
  id: Id;
  file: string;
  intent?: Statement;
  tags: Id[];
  tolerances: string[];
  sideEffects: string[];
  needsIsolation: boolean;
  retired: boolean;
  replacedBy?: Id;
  references: string[];
  links: Link[];
}

export interface Invariant {
  id: Id;
  file: string;
  appliesTo: string[];
  intent?: Statement;
  tags: Id[];
  retired: boolean;
  references: string[];
}

export interface Spec {
  product: { id: Id; name: string };
  version: string;
  settledWithinMs: number;
  terms: Map<string, string>;
  tags: Map<Id, string>;
  linkKinds: Map<Kind, LinkKind>;
  subjects: Map<Id, Subject>;
  invariants: Map<Id, Invariant>;
}

export interface Claim {
  id: Id;
  file: string;
  sameAsIntent: boolean;
  statement?: Statement;
  source?: string;
  links?: Link[];
}

export interface ClaimsSet {
  build: Id;
  file: string;
  specVersion: string;
  revision?: string;
  subjects: Map<Id, Claim>;
  invariants: Map<Id, Claim>;
}

export interface ObservedLink extends Link {
  result: Result;
}

export interface Observation {
  target: string;
  checked: Checked;
  at: number;
  revision?: string;
  result: Result;
  evidenceKind?: string;
  links: ObservedLink[];
}

export interface Report {
  build: Id;
  file: string;
  specVersion: string;
  revision?: string;
  selection: string;
  started: number;
  finished: number;
  results: Observation[];
  skipped: { id: string; reason: string }[];
}

export interface Build {
  id: Id;
  claims?: ClaimsSet;
  reports: Report[];
}

export interface Finding {
  code: string;
  level: Level;
  message: string;
  file?: string;
  subject?: Id;
  link?: Link;
  path?: Link[];
}

export interface Snapshot {
  spec?: Spec;
  builds: Map<Id, Build>;
  findings: Finding[];
}
