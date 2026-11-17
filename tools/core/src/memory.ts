import type { Source } from "./load.ts";

export function memorySource(files: Record<string, string>): Source {
  return {
    list: async () => Object.keys(files),
    read: async (path) => {
      const text = files[path];
      if (text === undefined) throw new Error(`No file at ${path}`);
      return text;
    },
  };
}
