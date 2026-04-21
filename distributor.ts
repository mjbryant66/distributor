#!/usr/bin/env bun
// Distributor — scan stalled artifacts and emit candidates for P/E/R scoring.
// Methodology: see RUBRIC.md (Probability × Effort × Risk triage).
//
// Usage:
//   bun run distributor.ts scan [--format=table|json] [--stale-hours=N]
//     [--scan-dir=PATH] [--scan-dir=PATH2] [--priorities=PATH] [--observations=PATH]

import { readdirSync, statSync, readFileSync } from "node:fs";
import { join, extname, basename } from "node:path";

type CandidateType =
  | "md" | "html" | "docx" | "pdf" | "txt" | "doc"
  | "observation" | "priority-item";

type Candidate = {
  source: string;
  path: string;
  title: string;
  age_hours: number;
  size_kb: number;
  type: CandidateType;
  extra?: Record<string, string>;
};

type Frontmatter = Record<string, string | string[]>;

const RELEVANT_EXTS = new Set([".md", ".html", ".docx", ".pdf", ".txt", ".doc"]);
const EXCLUDE_PREFIX = ["~$", "."];
const EXCLUDE_PATTERN = [/^Screen ?Shot/i, /^Screenshot/i];

function ageHours(mtimeMs: number, now: number): number {
  return Math.round((now - mtimeMs) / 3600 / 1000);
}

function sizeKb(bytes: number): number {
  return Math.round(bytes / 1024);
}

function fmString(value: string | string[] | undefined, fallback: string): string {
  if (Array.isArray(value)) return value.join(",");
  return value ?? fallback;
}

type Args = {
  cmd: string;
  format: string;
  staleHours: number;
  scanDirs: string[];
  prioritiesPath?: string;
  observationsPath?: string;
};

function parseArgs(argv: string[]): Args {
  const cmd = argv[0] ?? "scan";
  let format = "json";
  let staleHours = 24;
  const scanDirs: string[] = [];
  let prioritiesPath: string | undefined;
  let observationsPath: string | undefined;
  for (const arg of argv.slice(1)) {
    if (arg.startsWith("--format=")) format = arg.slice(9);
    else if (arg.startsWith("--stale-hours=")) staleHours = Number(arg.slice(14));
    else if (arg.startsWith("--scan-dir=")) scanDirs.push(arg.slice(11));
    else if (arg.startsWith("--priorities=")) prioritiesPath = arg.slice(13);
    else if (arg.startsWith("--observations=")) observationsPath = arg.slice(15);
  }
  return { cmd, format, staleHours, scanDirs, prioritiesPath, observationsPath };
}

function scanDir(dir: string, staleHours: number, now: number): Candidate[] {
  const cutoff = now - staleHours * 3600 * 1000;
  let entries: string[];
  try { entries = readdirSync(dir); } catch { return []; }
  const results: Candidate[] = [];
  for (const name of entries) {
    if (EXCLUDE_PREFIX.some((p) => name.startsWith(p))) continue;
    if (EXCLUDE_PATTERN.some((re) => re.test(name))) continue;
    const ext = extname(name).toLowerCase();
    if (!RELEVANT_EXTS.has(ext)) continue;
    const full = join(dir, name);
    let stat;
    try { stat = statSync(full); } catch { continue; }
    if (!stat.isFile() || stat.mtimeMs > cutoff) continue;
    results.push({
      source: `dir:${dir}`,
      path: full,
      title: basename(name, ext),
      age_hours: ageHours(stat.mtimeMs, now),
      size_kb: sizeKb(stat.size),
      type: ext.slice(1) as CandidateType,
    });
  }
  return results;
}

function parseFrontmatter(body: string): Frontmatter {
  const match = body.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const fm: Frontmatter = {};
  for (const line of match[1].split("\n")) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (!kv) continue;
    const [, key, value] = kv;
    if (value.startsWith("[") && value.endsWith("]")) {
      fm[key] = value.slice(1, -1).split(",").map((s) => s.trim().replace(/^["']|["']$/g, ""));
    } else {
      fm[key] = value.replace(/^["']|["']$/g, "");
    }
  }
  return fm;
}

// Scan a directory of observation markdown files. Expects frontmatter with
// a `tags` array. Only items tagged `graveyard` or `graveyard-risk` are
// surfaced (i.e. stalled observations ready for triage).
function scanObservations(dir: string, now: number): Candidate[] {
  let entries: string[];
  try { entries = readdirSync(dir); } catch { return []; }
  const results: Candidate[] = [];
  for (const name of entries) {
    if (!name.endsWith(".md")) continue;
    const full = join(dir, name);
    let body: string;
    let stat;
    try {
      body = readFileSync(full, "utf8");
      stat = statSync(full);
    } catch { continue; }
    const fm = parseFrontmatter(body);
    const tags = Array.isArray(fm.tags) ? fm.tags : [];
    if (!tags.some((t) => t === "graveyard" || t === "graveyard-risk")) continue;
    results.push({
      source: `observations:${dir}`,
      path: full,
      title: fmString(fm.title, name),
      age_hours: ageHours(stat.mtimeMs, now),
      size_kb: sizeKb(stat.size),
      type: "observation",
      extra: { tags: tags.join(","), id: fmString(fm.id, "") },
    });
  }
  return results;
}

type PriorityItem = { title?: string; owner?: string; why?: string };
type PriorityBlock = { project?: string; priority?: string; items?: PriorityItem[] };

// Scan a JSON file of the shape {focus: [{project, priority, items: [...]}]}.
// Each item becomes a candidate; project/priority are carried in `extra`.
function scanPriorities(path: string): Candidate[] {
  let raw: string;
  try { raw = readFileSync(path, "utf8"); } catch { return []; }
  let data: { focus?: PriorityBlock[] };
  try { data = JSON.parse(raw); } catch { return []; }
  const results: Candidate[] = [];
  for (const block of data.focus ?? []) {
    const project = block.project ?? "unknown";
    for (const item of block.items ?? []) {
      results.push({
        source: `priorities:${path}`,
        path,
        title: item.title ?? "",
        age_hours: 0,
        size_kb: 0,
        type: "priority-item",
        extra: {
          project,
          owner: item.owner ?? "",
          why: (item.why ?? "").slice(0, 400),
          priority: block.priority ?? "",
        },
      });
    }
  }
  return results;
}

function renderTable(rows: Candidate[]): string {
  const lines: string[] = [];
  lines.push("| # | Source | Title | Age (h) | Type | Path |");
  lines.push("|---|--------|-------|---------|------|------|");
  rows.forEach((r, i) => {
    const title = r.title.length > 60 ? r.title.slice(0, 57) + "..." : r.title;
    lines.push(`| ${i + 1} | ${r.source} | ${title} | ${r.age_hours} | ${r.type} | ${r.path} |`);
  });
  return lines.join("\n");
}

function main() {
  const { cmd, format, staleHours, scanDirs, prioritiesPath, observationsPath } =
    parseArgs(process.argv.slice(2));
  if (cmd !== "scan") {
    console.error(`Unknown command: ${cmd}. Try: scan`);
    process.exit(1);
  }
  const now = Date.now();
  const candidates: Candidate[] = [];
  for (const dir of scanDirs) candidates.push(...scanDir(dir, staleHours, now));
  if (observationsPath) candidates.push(...scanObservations(observationsPath, now));
  if (prioritiesPath) candidates.push(...scanPriorities(prioritiesPath));

  if (format === "table") {
    console.log(renderTable(candidates));
  } else {
    console.log(JSON.stringify(candidates, null, 2));
  }
}

main();
