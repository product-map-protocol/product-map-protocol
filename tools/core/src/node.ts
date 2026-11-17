import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import type { Source } from "./load.ts";

export function directorySource(root: string): Source {
  return {
    list: async () =>
      (await readdir(root, { recursive: true, withFileTypes: true }))
        .filter((entry) => entry.isFile())
        .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join("/")),
    read: (path) => readFile(join(root, path), "utf8"),
  };
}
