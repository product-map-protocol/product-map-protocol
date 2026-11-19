import { parse as parseYaml } from "yaml";
import { validate, type FileKind } from "./schema.ts";
import type {
  Build,
  Claim,
  ClaimsSet,
  Finding,
  Invariant,
  Link,
  LinkKind,
  Observation,
  ObservedLink,
  Report,
  Snapshot,
  Spec,
  Statement,
  Subject,
} from "./types.ts";
import { durationMs, timestampMs } from "./values.ts";

export interface Source {
  list(): Promise<string[]>;
  read(path: string): Promise<string>;
}

type Raw = Record<string, any>;

const FILE = /\.(spec|claims|observations)\.ya?ml$/;
const LINK_KEYS = new Set(["within", "result", "evidence", "negative-control"]);

export async function load(source: Source): Promise<Snapshot> {
  const findings: Finding[] = [];
  const files = new Map<string, { kind: FileKind; data: Raw }>();

  for (const path of (await source.list()).filter((path) => FILE.test(path)).sort()) {
    let data: unknown;
    try {
      data = parseYaml(await source.read(path));
    } catch (error) {
      findings.push({ code: "invalid-yaml", level: "error", file: path, message: String(error) });
      continue;
    }
    const kind = data && typeof data === "object" ? (Object.keys(data)[0] as FileKind) : undefined;
    if (!kind || !["spec", "claims", "observations"].includes(kind)) {
      findings.push({
        code: "unknown-file",
        level: "error",
        file: path,
        message: "The first key must be spec, claims or observations.",
      });
      continue;
    }
    if (FILE.exec(path)![1] !== kind) {
      findings.push({
        code: "kind-mismatch",
        level: "error",
        file: path,
        message: `The first key is ${kind}, but the file name says otherwise.`,
      });
      continue;
    }
    const errors = validate(kind, data);
    for (const message of errors) findings.push({ code: "schema", level: "error", file: path, message });
    if (errors.length === 0) files.set(path, { kind, data: data as Raw });
  }

  const spec = loadSpec(files, findings);
  const builds = new Map<string, Build>();
  const buildOf = (id: string) => builds.get(id) ?? builds.set(id, { id, reports: [] }).get(id)!;
  for (const [path, { kind, data }] of files) {
    if (kind === "claims") {
      const build = buildOf(data.build);
      if (build.claims) {
        findings.push({
          code: "duplicate-claims-set",
          level: "error",
          file: path,
          message: `Build ${data.build} already has a claims set.`,
        });
      } else {
        build.claims = toClaimsSet(path, data);
      }
    }
    if (kind === "observations") buildOf(data.build).reports.push(toReport(path, data, findings));
  }
  return { ...(spec && { spec }), builds, findings };
}

function loadSpec(files: Map<string, { kind: FileKind; data: Raw }>, findings: Finding[]): Spec | undefined {
  const specFiles = [...files].filter(([, file]) => file.kind === "spec");
  const roots = specFiles.filter(([, file]) => file.data.product);
  if (roots.length !== 1) {
    if (specFiles.length > 0 || roots.length > 1) {
      findings.push({
        code: "root-spec",
        level: "error",
        message: `Expected one root spec file with a product key, found ${roots.length}.`,
      });
    }
    return undefined;
  }
  const [rootPath, { data: root }] = roots[0]!;
  const base = rootPath.includes("/") ? rootPath.slice(0, rootPath.lastIndexOf("/") + 1) : "";
  const listed = new Set<string>([rootPath, ...(root.files ?? []).map((file: string) => base + file)]);

  const spec: Spec = {
    product: root.product,
    version: root.version,
    settledWithinMs: durationMs(root["settled-within"]),
    terms: new Map(),
    tags: new Map(),
    linkKinds: new Map(),
    subjects: new Map(),
    invariants: new Map(),
  };

  for (const path of listed) {
    const file = files.get(path);
    if (!file) {
      findings.push({
        code: "missing-spec-file",
        level: "error",
        file: rootPath,
        message: `${path} is listed but missing or invalid.`,
      });
      continue;
    }
    mergeInto(spec, path, file.data, findings);
  }
  for (const [path] of specFiles) {
    if (!listed.has(path)) {
      findings.push({
        code: "unlisted-spec-file",
        level: "warning",
        file: path,
        message: "Not listed in the root spec file's files.",
      });
    }
  }
  return spec;
}

function mergeInto(spec: Spec, path: string, data: Raw, findings: Finding[]): void {
  const once = <V>(map: Map<string, V>, key: string, value: V, what: string) => {
    if (map.has(key))
      findings.push({
        code: `duplicate-${what}`,
        level: "error",
        file: path,
        message: `${key} is declared more than once.`,
      });
    else map.set(key, value);
  };
  for (const [term, meaning] of Object.entries(data.terms ?? {})) once(spec.terms, term, meaning as string, "term");
  for (const [tag, meaning] of Object.entries(data.tags ?? {})) once(spec.tags, tag, meaning as string, "tag");
  for (const [kind, value] of Object.entries(data["link-kinds"] ?? {})) {
    const declared: LinkKind =
      typeof value === "string"
        ? { meaning: value, effect: false }
        : { meaning: (value as Raw).meaning, effect: (value as Raw).effect ?? false };
    once(spec.linkKinds, kind, declared, "link-kind");
  }
  for (const raw of data.subjects ?? []) {
    const subject: Subject = {
      id: raw.id,
      file: path,
      ...(raw.intent !== undefined && { intent: toStatement(raw.intent) }),
      tags: raw.tags ?? [],
      tolerances: raw.tolerances ?? [],
      sideEffects: raw["side-effects"] ?? [],
      needsIsolation: raw["needs-isolation"] ?? false,
      retired: raw.retired !== undefined,
      ...(raw.retired?.["replaced-by"] && { replacedBy: raw.retired["replaced-by"] }),
      references: raw.references ?? [],
      links: (raw.links ?? []).map((link: Raw) => toLink(raw.id, link)),
    };
    if (spec.invariants.has(subject.id))
      findings.push({
        code: "duplicate-id",
        level: "error",
        file: path,
        message: `${subject.id} is also an invariant.`,
      });
    else once(spec.subjects, subject.id, subject, "id");
  }
  for (const raw of data.invariants ?? []) {
    const invariant: Invariant = {
      id: raw.id,
      file: path,
      appliesTo: raw["applies-to"],
      ...(raw.intent !== undefined && { intent: toStatement(raw.intent) }),
      tags: raw.tags ?? [],
      retired: raw.retired !== undefined,
      references: raw.references ?? [],
    };
    if (spec.subjects.has(invariant.id))
      findings.push({
        code: "duplicate-id",
        level: "error",
        file: path,
        message: `${invariant.id} is also a subject.`,
      });
    else once(spec.invariants, invariant.id, invariant, "id");
  }
}

export function toStatement(raw: string | Raw): Statement {
  if (typeof raw === "string") return { text: raw };
  return {
    text: raw.text,
    ...(raw.given && { given: raw.given }),
    ...(raw.within && { within: raw.within }),
    ...(raw.examples && { examples: raw.examples }),
  };
}

function linkKind(raw: Raw, fixed: Set<string>): [string, string][] {
  return Object.entries(raw).filter(([key]) => !fixed.has(key) && !key.startsWith("x-")) as [string, string][];
}

function toLink(from: string, raw: Raw): Link {
  const [[kind, to]] = linkKind(raw, LINK_KEYS) as [[string, string]];
  return { from, kind, to, ...(raw.within && { within: raw.within }) };
}

function toClaim(path: string, raw: Raw): Claim {
  return {
    id: raw.id,
    file: path,
    sameAsIntent: raw["same-as-intent"] === true,
    ...(raw.claim !== undefined && { statement: toStatement(raw.claim) }),
    ...(raw.source && { source: raw.source }),
    ...(raw.links && { links: raw.links.map((link: Raw) => toLink(raw.id, link)) }),
  };
}

function toClaimsSet(path: string, data: Raw): ClaimsSet {
  return {
    build: data.build,
    file: path,
    specVersion: data["spec-version"],
    ...(data.revision && { revision: String(data.revision) }),
    subjects: new Map((data.subjects ?? []).map((raw: Raw) => [raw.id, toClaim(path, raw)])),
    invariants: new Map((data.invariants ?? []).map((raw: Raw) => [raw.id, toClaim(path, raw)])),
  };
}

function toReport(path: string, data: Raw, findings: Finding[]): Report {
  const revision: string | undefined = data.revision === undefined ? undefined : String(data.revision);
  const results: Observation[] = (data.results ?? []).map((raw: Raw) => {
    const links: ObservedLink[] = [];
    for (const link of raw.links ?? []) {
      const kinds = linkKind(link, LINK_KEYS);
      if (kinds.length !== 1) {
        findings.push({
          code: "malformed-link",
          level: "error",
          file: path,
          subject: raw.id,
          message: `An observed link needs exactly one kind key, found ${kinds.length}.`,
        });
        continue;
      }
      links.push({ ...toLink(raw.id, link), result: link.result });
    }
    return {
      target: raw.id,
      checked: raw.checked,
      at: timestampMs(raw.at),
      ...(revision && { revision }),
      result: raw.result,
      ...(raw["evidence-kind"] && { evidenceKind: raw["evidence-kind"] }),
      links,
    };
  });
  return {
    build: data.build,
    file: path,
    specVersion: data["spec-version"],
    ...(revision && { revision }),
    selection: data.selection,
    started: timestampMs(data.started),
    finished: timestampMs(data.finished),
    results,
    skipped: data.skipped ?? [],
  };
}
