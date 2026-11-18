import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

export interface Skill {
  name: string;
  description: string;
  body: string;
}

// Built, the skills are copied beside pipviz.js; from source they're read from agents/.
const FOLDER = [join(import.meta.dirname, "skills"), join(import.meta.dirname, "../../../agents/skills")].find(
  existsSync,
);

export function readSkills(): Skill[] {
  if (!FOLDER) return [];
  return readdirSync(FOLDER, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const text = readFileSync(join(FOLDER, entry.name, "SKILL.md"), "utf8");
      const [, front = "", body = text] = /^---\n([\s\S]*?)\n---\n+([\s\S]*)$/.exec(text) ?? [];
      const { name, description } = parse(front) as { name: string; description: string };
      return { name, description, body: body.trimEnd() };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
