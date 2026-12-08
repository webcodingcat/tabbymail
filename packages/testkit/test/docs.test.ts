import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COMMANDS, CONFIG_VARIABLES } from "@tabbymail/service";

const ROOT = resolve(import.meta.dirname, "../../..");

// Slugs of the user guide pages, one per built workflow (docs/user/<slug>.md).
// Each phase that builds a workflow adds its slug here.
const BUILT_WORKFLOWS: readonly string[] = [
  "set-up-account",
  "remove-a-device",
  "forgot-password",
];

function read(path: string): string {
  return readFileSync(join(ROOT, path), "utf8");
}

function markdownFiles(dir: string): string[] {
  const full = join(ROOT, dir);
  if (!existsSync(full)) return [];
  return readdirSync(full, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".md"))
    .map((name) => join(dir, name));
}

function withoutCodeBlocks(text: string): string {
  return text.replace(/^```[\s\S]*?^```/gm, "");
}

// Words inside backtick spans, e.g. `tabbymail serve --help` gives three.
function backtickWords(text: string): Set<string> {
  const words = new Set<string>();
  for (const match of text.matchAll(/`([^`\n]+)`/g)) {
    for (const word of (match[1] ?? "").split(/\s+/)) {
      if (word) words.add(word);
    }
  }
  return words;
}

describe("docs", () => {
  it("DOC_01", () => {
    const words = backtickWords(read("docs/operations/commands.md"));
    expect(COMMANDS.length).toBeGreaterThan(0);
    for (const command of COMMANDS) {
      for (const name of [command.name, ...command.options]) {
        expect(words, `${name} in commands.md`).toContain(name);
      }
    }
  });

  it("DOC_02", () => {
    const text = read("docs/operations/configuration.md");
    const described = new Set(text.match(/TABBYMAIL_[A-Z0-9_]+/g) ?? []);
    for (const name of CONFIG_VARIABLES) {
      expect(text, `${name} in configuration.md`).toContain(`\`${name}\``);
    }
    for (const name of described) {
      expect(
        CONFIG_VARIABLES as readonly string[],
        `${name} is read`,
      ).toContain(name);
    }
  });

  it("DOC_03", () => {
    const files = [
      "README.md",
      "CONTRIBUTING.md",
      ...markdownFiles("docs"),
    ].filter((file) => existsSync(join(ROOT, file)));
    const broken: string[] = [];
    for (const file of files) {
      const text = withoutCodeBlocks(read(file));
      for (const match of text.matchAll(
        /\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g,
      )) {
        const target = match[1] ?? "";
        if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#")) {
          continue;
        }
        const path = decodeURIComponent(target.split(/[#?]/)[0] ?? "");
        if (!existsSync(resolve(ROOT, dirname(file), path))) {
          broken.push(`${file} -> ${target}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });

  it("DOC_04", () => {
    const uiSpec = read(".project/UI-SPEC.md");
    const section = uiSpec.split(/^## Views\s*$/m)[1]?.split(/^## /m)[0] ?? "";
    const views = new Set(
      [...section.matchAll(/^- (.+)$/gm)].map((m) =>
        (m[1] ?? "").split(":")[0]!.trim(),
      ),
    );
    expect(views.size).toBeGreaterThan(0);
    for (const file of markdownFiles("docs/user")) {
      for (const match of read(file).matchAll(/\*\*([^*]+)\*\* view/g)) {
        expect(views, `${match[1]} in ${file}`).toContain(match[1]);
      }
    }
  });

  it("DOC_05", () => {
    const required = [
      "docs/operations/installation.md",
      "docs/operations/configuration.md",
      "docs/operations/commands.md",
      "docs/operations/backup.md",
      "docs/operations/update.md",
      "README.md",
      "CONTRIBUTING.md",
      "docs/dev/README.md",
      ...BUILT_WORKFLOWS.map((slug) => `docs/user/${slug}.md`),
    ];
    const missing = required.filter((file) => !existsSync(join(ROOT, file)));
    expect(missing).toEqual([]);
  });
});
