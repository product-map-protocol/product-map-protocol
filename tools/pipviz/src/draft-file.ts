import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDraft } from "../app/drafts.ts";

export class UsageError extends Error {}

export function draftFile(folder: string, name: string | undefined): string {
  const drafts = join(folder, "drafts");
  const available = existsSync(drafts)
    ? readdirSync(drafts)
        .filter((file) => file.endsWith(".draft.yaml"))
        .map((file) => file.replace(/\.draft\.yaml$/, ""))
    : [];
  if (!name || !available.includes(name)) {
    throw new UsageError(
      available.length === 0
        ? "This product has no drafts yet. Start one in pipviz view."
        : `${name ? `No draft called ${name}. ` : "Name a draft. "}Drafts: ${available.join(", ")}.`,
    );
  }
  return join(drafts, `${name}.draft.yaml`);
}

export function readDraft(folder: string, name: string | undefined): ReturnType<typeof parseDraft> {
  return parseDraft(name!, readFileSync(draftFile(folder, name), "utf8"));
}
