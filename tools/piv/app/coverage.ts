import type { Id, Snapshot } from "core";

export interface Completeness {
  parts: number;
  withIntent: number;
  traced: number;
  untraced: Id[];
}

const withoutExtension = (path: string) => path.replace(/\.[^/.]+$/, "");

export function sourcePaths(snapshot: Snapshot): string[] {
  const paths = new Set<string>();
  for (const build of snapshot.builds.values()) {
    for (const claim of build.claims?.subjects.values() ?? []) {
      for (const part of claim.source?.split(", ") ?? []) {
        const path = part.split(" ")[0];
        if (path) paths.add(path.replace(/\/$/, ""));
      }
    }
  }
  return [...paths];
}

export function undescribedFiles(files: string[], sources: string[]): string[] {
  const exact = new Set(sources.flatMap((source) => [source, withoutExtension(source)]));
  return files.filter(
    (file) =>
      !exact.has(file) &&
      !exact.has(withoutExtension(file)) &&
      !sources.some((source) => file.startsWith(`${source}/`)),
  );
}

export function completeness(snapshot: Snapshot, ids: Id[], build: Id | undefined): Completeness {
  const claims = build ? snapshot.builds.get(build)?.claims : undefined;
  const untraced = ids.filter((id) => {
    const claim = claims?.subjects.get(id);
    const subject = snapshot.spec?.subjects.get(id);
    return claim ? claim.links === undefined : (subject?.links.length ?? 0) === 0 && !claims;
  });
  return {
    parts: ids.length,
    withIntent: ids.filter((id) => snapshot.spec?.subjects.get(id)?.intent).length,
    traced: ids.length - untraced.length,
    untraced,
  };
}

export function byFolder(files: string[]): [string, string[]][] {
  const groups = new Map<string, string[]>();
  for (const file of files) {
    const folder = file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : ".";
    (groups.get(folder) ?? groups.set(folder, []).get(folder)!).push(file);
  }
  return [...groups].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}
