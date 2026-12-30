import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const skillsDirectory = path.dirname(fileURLToPath(import.meta.url));

function readMetadataField(frontMatter, fieldName, filePath) {
  const match = frontMatter.match(new RegExp(`^${fieldName}:\\s*(.*?)\\s*$`, "m"));
  const value = match?.[1]?.replace(/^(['"])(.*)\1$/, "$2").trim();
  if (!value) {
    throw new Error(`Skill file is missing ${fieldName}: ${filePath}`);
  }
  return value;
}

export async function loadSkills() {
  const entries = await readdir(skillsDirectory, { withFileTypes: true });
  const skillDirectories = entries
    .filter((entry) => entry.isDirectory())
    .sort((left, right) => left.name.localeCompare(right.name));

  const loadedSkills = await Promise.all(skillDirectories.map(async (entry) => {
    const skillDirectory = path.join(skillsDirectory, entry.name);
    const files = await readdir(skillDirectory);
    if (!files.includes("SKILL.md")) return null;

    const filePath = path.join(skillDirectory, "SKILL.md");
    const contents = await readFile(filePath, "utf8");
    const frontMatterMatch = contents.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    if (!frontMatterMatch) {
      throw new Error(`Skill file is missing top-level YAML front matter: ${filePath}`);
    }

    return {
      id: entry.name,
      name: readMetadataField(frontMatterMatch[1], "name", filePath),
      description: readMetadataField(frontMatterMatch[1], "description", filePath),
      instructions: contents.slice(frontMatterMatch[0].length).trim(),
    };
  }));

  return loadedSkills.filter(Boolean);
}
