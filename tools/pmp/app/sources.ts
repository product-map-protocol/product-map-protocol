import { memorySource, type Source } from "core";
import { parse } from "yaml";

const bundled = import.meta.glob("../../../examples/*/**/*.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const PRODUCT_FILE = /\.(spec|claims|observations)\.ya?ml$/;
const DRAFT_FILE = /^drafts\/([a-z0-9-]+)\.draft\.yaml$/;

function exampleFiles(name: string): Record<string, string> {
  const prefix = `../../../examples/${name}/`;
  return Object.fromEntries(
    Object.entries(bundled)
      .filter(([path]) => path.startsWith(prefix))
      .map(([path, text]) => [path.slice(prefix.length), text]),
  );
}

export const EXAMPLES = [...new Set(Object.keys(bundled).map((path) => path.split("/")[4]!))];

export function exampleName(name: string): string {
  return (parse(exampleFiles(name)["product.spec.yaml"] ?? "")?.product?.name as string | undefined) ?? name;
}

export function exampleSource(name: string): Source {
  return memorySource(
    Object.fromEntries(Object.entries(exampleFiles(name)).filter(([path]) => PRODUCT_FILE.test(path))),
  );
}

export function exampleDrafts(name: string): DraftStore {
  const drafts = new Map(
    Object.entries(exampleFiles(name)).flatMap(([path, text]) => {
      const match = DRAFT_FILE.exec(path);
      return match ? [[match[1]!, text] as const] : [];
    }),
  );
  return {
    list: async () => Object.fromEntries(drafts),
    save: async (draft, text) => void drafts.set(draft, text),
    remove: async (draft) => void drafts.delete(draft),
    confirm: async () => "This is a demo: confirming writes to the product's files, which only pmp view can do.",
  };
}

export async function folderSource(files: FileList): Promise<Source> {
  const entries = await Promise.all(
    [...files].map(async (file) => {
      const path = file.webkitRelativePath || file.name;
      return [path.slice(path.indexOf("/") + 1), await file.text()] as const;
    }),
  );
  return memorySource(Object.fromEntries(entries));
}

export async function servedSource(): Promise<Source | undefined> {
  try {
    const response = await fetch("/@product", { cache: "no-store" });
    if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return undefined;
    const files = (await response.json()) as Record<string, string>;
    return Object.keys(files).length > 0 ? memorySource(files) : undefined;
  } catch {
    return undefined;
  }
}

export async function servedCode(): Promise<string[] | undefined> {
  try {
    const response = await fetch("/@product/code", { cache: "no-store" });
    if (!response.ok) return undefined;
    return ((await response.json()) as string[] | null) ?? undefined;
  } catch {
    return undefined;
  }
}

const WRITE = { "X-PMP-Request": "1" };

export async function embedsAllowed(): Promise<boolean> {
  try {
    const response = await fetch("/@product/embeds", { cache: "no-store" });
    return response.ok && response.headers.get("content-type")?.includes("application/json") === true
      ? ((await response.json()) as unknown) === true
      : false;
  } catch {
    return false;
  }
}

export interface DraftStore {
  list(): Promise<Record<string, string>>;
  save(name: string, text: string): Promise<void>;
  remove(name: string): Promise<void>;
  confirm(confirmation: unknown): Promise<string | undefined>;
}

export async function servedDrafts(): Promise<DraftStore | undefined> {
  const list = async () =>
    (await (await fetch("/@product/drafts", { cache: "no-store" })).json()) as Record<string, string>;
  try {
    await list();
  } catch {
    return undefined;
  }
  return {
    list,
    save: async (name, text) => {
      await fetch(`/@product/drafts/${name}`, { method: "PUT", headers: WRITE, body: text });
    },
    remove: async (name) => {
      await fetch(`/@product/drafts/${name}`, { method: "DELETE", headers: WRITE });
    },
    confirm: async (confirmation) => {
      const response = await fetch("/@product/confirm", {
        method: "POST",
        headers: { ...WRITE, "Content-Type": "application/json" },
        body: JSON.stringify(confirmation),
      });
      return response.ok ? undefined : await response.text();
    },
  };
}
