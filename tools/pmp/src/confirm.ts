import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { load, queries, type Link, type Statement } from "core";
import { directorySource } from "core/node";
import { isMap, isSeq, parseDocument, YAMLMap, YAMLSeq, type Document } from "yaml";

export interface ConfirmedSubject {
  id: string;
  intent?: string | Statement;
  links?: Link[];
  removeLinks?: Link[];
}

export interface Confirmation {
  subjects: ConfirmedSubject[];
  bump: "minor" | "major";
}

const linkItem = ({ kind, to, within }: Link) => ({ [kind]: to, ...(within && { within }) });

function matches(item: unknown, link: Link): boolean {
  return isMap(item) && item.get(link.kind) === link.to;
}

function bumped(version: string, bump: Confirmation["bump"]): string {
  const [major = 0, minor = 0] = version.split(/[.+-]/).map(Number);
  return bump === "major" ? `${major + 1}.0.0` : `${major}.${minor + 1}.0`;
}

export interface Confirmed {
  files: string[];
  version: string;
}

export async function confirm(product: string, confirmation: Confirmation): Promise<Confirmed> {
  const errors = async () =>
    new Set(
      queries
        .validate(await load(directorySource(product)))
        .filter((finding) => finding.level === "error")
        .map((finding) => `${finding.code} ${finding.file ?? ""} ${finding.message}`),
    );
  const existing = await errors();
  const rootPath = join(product, "product.spec.yaml");
  const originals = new Map<string, string>();
  const documents = new Map<string, Document>();
  const open = async (path: string) => {
    const text = await readFile(path, "utf8");
    originals.set(path, text);
    documents.set(path, parseDocument(text));
  };
  await open(rootPath);
  const root = documents.get(rootPath)!;
  for (const file of (root.toJS().files ?? []) as string[]) await open(join(dirname(rootPath), file));

  const located = new Map<string, { document: Document; item: YAMLMap }>();
  for (const document of documents.values()) {
    const subjects = document.get("subjects");
    if (!isSeq(subjects)) continue;
    for (const item of subjects.items)
      if (isMap(item)) located.set(String(item.get("id")), { document, item: item as YAMLMap });
  }

  const home = (id: string): Document => {
    for (let prefix = id; prefix.includes("/");) {
      prefix = prefix.slice(0, prefix.lastIndexOf("/"));
      const found = located.get(prefix);
      if (found) return found.document;
    }
    return root;
  };

  const changed = new Set<Document>([root]);
  for (const subject of confirmation.subjects) {
    let entry = located.get(subject.id);
    if (!entry) {
      if (!subject.intent) throw new Error(`${subject.id} needs an intent to go into the spec.`);
      const document = home(subject.id);
      if (!isSeq(document.get("subjects"))) document.set("subjects", new YAMLSeq());
      const item = document.createNode({ id: subject.id }) as YAMLMap;
      (document.get("subjects") as YAMLSeq).add(item);
      entry = { document, item };
      located.set(subject.id, entry);
    }
    const { document, item } = entry;
    changed.add(document);
    if (subject.intent) {
      const intent = typeof subject.intent === "string" ? { text: subject.intent } : subject.intent;
      const short = !intent.given?.length && !intent.within && !intent.examples;
      item.set("intent", short ? intent.text : document.createNode(intent));
    }
    const additions = subject.links ?? [];
    const removals = subject.removeLinks ?? [];
    if (additions.length === 0 && removals.length === 0) continue;
    if (!isSeq(item.get("links"))) item.set("links", new YAMLSeq());
    const links = item.get("links") as YAMLSeq;
    links.items = links.items.filter((link) => !removals.some((removed) => matches(link, removed)));
    for (const link of additions) {
      if (!links.items.some((existing) => matches(existing, link))) links.add(document.createNode(linkItem(link)));
    }
    if (links.items.length === 0) item.delete("links");
  }
  const version = bumped(String(root.get("version")), confirmation.bump);
  root.set("version", version);

  for (const [path, document] of documents) if (changed.has(document)) await writeFile(path, String(document));
  const added = [...(await errors())].filter((error) => !existing.has(error));
  if (added.length > 0) {
    for (const [path, text] of originals) await writeFile(path, text);
    throw new Error(`Confirming would make the product invalid: ${added.join("; ")}`);
  }
  const files = [...documents].filter(([, document]) => changed.has(document)).map(([path]) => relative(product, path));
  return { files: files.sort(), version };
}
