/**
 * Pure, testable core of CommitBrief: turns parsed commits into a
 * grouped, manager-readable markdown status update. No vscode imports.
 */

export interface Commit {
  hash: string;
  authorName: string;
  authorEmail: string;
  /** ISO 8601 author date */
  date: string;
  subject: string;
}

export interface Stats {
  commits: number;
  filesChanged: number;
  insertions: number;
  deletions: number;
}

export interface BriefOptions {
  repoName: string;
  sinceLabel: string; // e.g. "last 7 days"
  stats?: Stats;
  now?: Date; // injectable for tests
}

type Bucket =
  | "Features"
  | "Fixes"
  | "Refactoring"
  | "Performance"
  | "Docs"
  | "Tests"
  | "Build & CI"
  | "Other";

const BUCKET_ORDER: Bucket[] = [
  "Features",
  "Fixes",
  "Performance",
  "Refactoring",
  "Tests",
  "Docs",
  "Build & CI",
  "Other",
];

const TYPE_TO_BUCKET: Record<string, Bucket> = {
  feat: "Features",
  feature: "Features",
  fix: "Fixes",
  bugfix: "Fixes",
  hotfix: "Fixes",
  perf: "Performance",
  refactor: "Refactoring",
  style: "Refactoring",
  docs: "Docs",
  doc: "Docs",
  test: "Tests",
  tests: "Tests",
  build: "Build & CI",
  ci: "Build & CI",
  chore: "Build & CI",
  deps: "Build & CI",
  revert: "Fixes",
};

/** keyword fallbacks for non-conventional commit subjects, checked in order */
const KEYWORD_RULES: Array<[RegExp, Bucket]> = [
  [/\b(fix(es|ed)?|bug|resolve[sd]?|patch(ed)?|hotfix|correct(ed)?)\b/i, "Fixes"],
  [/\b(add(s|ed)?|implement(s|ed)?|introduce[sd]?|create[sd]?|new|support)\b/i, "Features"],
  [/\b(refactor(s|ed)?|clean\s?up|simplif(y|ied|ies)|restructure[sd]?|rename[sd]?|move[sd]?)\b/i, "Refactoring"],
  [/\b(optimi[sz]e[sd]?|speed(s)?\s?up|perf(ormance)?|faster|cache[sd]?)\b/i, "Performance"],
  [/\b(doc(s|umentation)?|readme|comment(s|ed)?)\b/i, "Docs"],
  [/\b(test(s|ed|ing)?|spec(s)?|coverage)\b/i, "Tests"],
  [/\b(bump(s|ed)?|upgrade[sd]?|update[sd]? dep|dependenc|ci\b|pipeline|workflow|release[sd]?|version)\b/i, "Build & CI"],
];

export interface ParsedSubject {
  bucket: Bucket;
  scope: string | null;
  breaking: boolean;
  description: string;
}

const CONVENTIONAL_RE = /^(\w+)(?:\(([^)]*)\))?(!)?:\s*(.+)$/;

export function parseSubject(subject: string): ParsedSubject {
  const trimmed = subject.trim();
  const m = trimmed.match(CONVENTIONAL_RE);
  if (m) {
    const type = m[1].toLowerCase();
    const bucket = TYPE_TO_BUCKET[type];
    if (bucket) {
      return {
        bucket,
        scope: m[2] ? m[2].trim() : null,
        breaking: m[3] === "!",
        description: tidy(m[4]),
      };
    }
  }
  for (const [re, bucket] of KEYWORD_RULES) {
    if (re.test(trimmed)) {
      return { bucket, scope: null, breaking: false, description: tidy(trimmed) };
    }
  }
  return { bucket: "Other", scope: null, breaking: false, description: tidy(trimmed) };
}

function tidy(s: string): string {
  let out = s.trim().replace(/\s+/g, " ");
  // strip trailing period, keep other punctuation
  out = out.replace(/\.$/, "");
  // strip leading ticket refs like "[ABC-123]" but keep them at the end
  const ticket = out.match(/^\[([A-Z]+-\d+)\]\s*/);
  if (ticket) {
    out = out.slice(ticket[0].length) + ` (${ticket[1]})`;
  }
  if (out.length > 0) {
    out = out[0].toUpperCase() + out.slice(1);
  }
  return out;
}

export function buildBrief(commits: Commit[], opts: BriefOptions): string {
  const now = opts.now ?? new Date();
  const dateStr = now.toISOString().slice(0, 10);

  const lines: string[] = [];
  lines.push(`# Status update — ${opts.repoName} (${opts.sinceLabel})`);
  lines.push("");
  lines.push(`_Generated ${dateStr} by CommitBrief_`);
  lines.push("");

  if (commits.length === 0) {
    lines.push(`No commits found in the ${opts.sinceLabel}.`);
    lines.push("");
    return lines.join("\n");
  }

  if (opts.stats) {
    const s = opts.stats;
    lines.push(
      `**${s.commits} commit${s.commits === 1 ? "" : "s"}** · ` +
        `${s.filesChanged} file${s.filesChanged === 1 ? "" : "s"} changed · ` +
        `+${s.insertions} / −${s.deletions} lines`
    );
    lines.push("");
  }

  // group into buckets, dedupe identical descriptions
  const buckets = new Map<Bucket, Map<string, ParsedSubject>>();
  const breaking: ParsedSubject[] = [];
  for (const c of commits) {
    const parsed = parseSubject(c.subject);
    if (parsed.breaking) breaking.push(parsed);
    if (!buckets.has(parsed.bucket)) buckets.set(parsed.bucket, new Map());
    const key = (parsed.scope ? parsed.scope + "|" : "") + parsed.description.toLowerCase();
    if (!buckets.get(parsed.bucket)!.has(key)) {
      buckets.get(parsed.bucket)!.set(key, parsed);
    }
  }

  if (breaking.length > 0) {
    lines.push("## ⚠ Breaking changes");
    lines.push("");
    for (const b of breaking) {
      lines.push(`- ${withScope(b)}`);
    }
    lines.push("");
  }

  for (const bucket of BUCKET_ORDER) {
    const entries = buckets.get(bucket);
    if (!entries || entries.size === 0) continue;
    lines.push(`## ${bucket}`);
    lines.push("");
    // stable order: scoped items first grouped by scope, then unscoped
    const sorted = [...entries.values()].sort((a, b) => {
      const sa = a.scope ?? "￿";
      const sb = b.scope ?? "￿";
      return sa.localeCompare(sb) || a.description.localeCompare(b.description);
    });
    for (const e of sorted) {
      lines.push(`- ${withScope(e)}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

function withScope(p: ParsedSubject): string {
  return p.scope ? `**${p.scope}:** ${p.description}` : p.description;
}
