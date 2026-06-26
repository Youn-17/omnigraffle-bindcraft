import { execFile } from "node:child_process";
import { readFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, "..");
const ICONS_JSON = join(PROJECT_ROOT, "resources/iconpark/source/icons.json");
const ICONS_SOURCE = join(PROJECT_ROOT, "resources/iconpark/source");
const CACHE_DIR = join(PROJECT_ROOT, "resources/icon-cache");
const CONVERT_SCRIPT = join(PROJECT_ROOT, "scripts/convert_icon.py");

interface IconEntry {
  id: number;
  title: string;
  name: string;
  category: string;
  categoryCN: string;
  tag: string[];
  svg: string;
}

let iconCatalog: IconEntry[] | null = null;

async function loadCatalog(): Promise<IconEntry[]> {
  if (iconCatalog) return iconCatalog;
  const raw = await readFile(ICONS_JSON, "utf-8");
  iconCatalog = JSON.parse(raw);
  return iconCatalog!;
}

export async function searchIcons(
  query: string,
  limit = 20
): Promise<Array<{ name: string; title: string; category: string; tags: string[] }>> {
  const catalog = await loadCatalog();
  const q = query.toLowerCase();
  const scored: Array<{ entry: IconEntry; score: number }> = [];

  for (const entry of catalog) {
    let score = 0;
    if (entry.name.toLowerCase().includes(q)) score += 10;
    if (entry.title.toLowerCase().includes(q)) score += 8;
    if (entry.category.toLowerCase().includes(q)) score += 5;
    for (const tag of entry.tag) {
      if (tag.toLowerCase().includes(q)) score += 3;
    }
    if (score > 0) scored.push({ entry, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => ({
    name: s.entry.name,
    title: s.entry.title,
    category: s.entry.category,
    tags: s.entry.tag,
  }));
}

export async function listCategories(): Promise<
  Array<{ category: string; categoryCN: string; count: number }>
> {
  const catalog = await loadCatalog();
  const map = new Map<string, { categoryCN: string; count: number }>();
  for (const entry of catalog) {
    const existing = map.get(entry.category);
    if (existing) {
      existing.count++;
    } else {
      map.set(entry.category, { categoryCN: entry.categoryCN, count: 1 });
    }
  }
  return Array.from(map.entries()).map(([category, { categoryCN, count }]) => ({
    category,
    categoryCN,
    count,
  }));
}

export async function getIconPng(
  iconName: string,
  size = 128,
  color?: string
): Promise<string> {
  if (!existsSync(CACHE_DIR)) {
    await mkdir(CACHE_DIR, { recursive: true });
  }

  const colorSuffix = color ? `_${color.replace("#", "")}` : "";
  const cacheFile = join(CACHE_DIR, `${iconName}_${size}${colorSuffix}.png`);

  if (existsSync(cacheFile)) return cacheFile;

  const catalog = await loadCatalog();
  const entry = catalog.find((e) => e.name === iconName);
  if (!entry) throw new Error(`Icon "${iconName}" not found`);

  const svgPath = join(ICONS_SOURCE, entry.category, `${entry.name}.svg`);
  const hasSvgFile = existsSync(svgPath);

  const args = JSON.stringify({
    svg_path: hasSvgFile ? svgPath : undefined,
    svg_content: hasSvgFile ? undefined : entry.svg,
    output_path: cacheFile,
    size,
    color: color || null,
  });

  return new Promise((resolve, reject) => {
    execFile("python3", [CONVERT_SCRIPT, args], (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      try {
        const result = JSON.parse(stdout.trim());
        if (result.ok) resolve(cacheFile);
        else reject(new Error(result.error));
      } catch {
        reject(new Error(`Convert failed: ${stdout} ${stderr}`));
      }
    });
  });
}

const SCIENCE_ICONS: Record<string, string[]> = {
  data: ["data", "database", "data-file", "data-sheet", "table-file", "data-four"],
  analysis: ["analysis", "chart-line", "trend", "chart-pie", "chart-histogram", "average"],
  experiment: ["experiment", "experiment-one", "flask", "test-tube"],
  document: ["file-text", "doc-detail", "notes", "book-one", "paper"],
  compute: ["cpu", "code", "terminal", "code-brackets", "computing"],
  network: ["network-tree", "connection-point", "api", "cloud-server", "branch-one"],
  search: ["search", "find", "preview-open", "zoom-in"],
  process: ["process", "setting-two", "tool", "config"],
  result: ["success", "check-one", "chart-line-area", "trophy"],
  error: ["close-one", "attention", "caution", "error"],
  user: ["people", "user", "group", "peoples-two"],
  time: ["time", "timer", "calendar", "schedule"],
  storage: ["save", "folder-open", "hard-disk", "server"],
  communication: ["mail", "message", "communication", "phone-telephone"],
  security: ["lock", "shield", "safe", "protection"],
  ai: ["robot", "brain", "magic-wand", "auto-focus"],
};

export function suggestIcons(context: string): string[] {
  const lower = context.toLowerCase();
  const suggestions: string[] = [];
  for (const [category, icons] of Object.entries(SCIENCE_ICONS)) {
    if (lower.includes(category)) {
      suggestions.push(...icons.slice(0, 3));
    }
  }
  if (suggestions.length === 0) {
    for (const [, icons] of Object.entries(SCIENCE_ICONS)) {
      suggestions.push(icons[0]);
    }
  }
  return [...new Set(suggestions)].slice(0, 10);
}
