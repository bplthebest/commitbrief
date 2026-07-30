/**
 * Thin git wrapper — runs git in the workspace folder via child_process.
 * No vscode imports so it stays unit-testable.
 */
import { execFile } from "child_process";
import { Commit, Stats } from "./summarize";

const FIELD_SEP = "\x1f";
const RECORD_SEP = "\x1e";

function runGit(cwd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      "git",
      args,
      { cwd, maxBuffer: 20 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          reject(new Error(stderr.trim() || err.message));
        } else {
          resolve(stdout);
        }
      }
    );
  });
}

export async function isGitRepo(cwd: string): Promise<boolean> {
  try {
    const out = await runGit(cwd, ["rev-parse", "--is-inside-work-tree"]);
    return out.trim() === "true";
  } catch {
    return false;
  }
}

export async function getUserEmail(cwd: string): Promise<string | null> {
  try {
    const out = await runGit(cwd, ["config", "user.email"]);
    const email = out.trim();
    return email.length > 0 ? email : null;
  } catch {
    return null;
  }
}

export interface LogOptions {
  days: number;
  authorEmail?: string;
  includeMerges: boolean;
}

export async function getCommits(cwd: string, opts: LogOptions): Promise<Commit[]> {
  const args = [
    "log",
    `--since=${opts.days}.days`,
    `--pretty=format:%H${FIELD_SEP}%an${FIELD_SEP}%ae${FIELD_SEP}%aI${FIELD_SEP}%s${RECORD_SEP}`,
  ];
  if (!opts.includeMerges) args.push("--no-merges");
  if (opts.authorEmail) args.push(`--author=${opts.authorEmail}`);

  const out = await runGit(cwd, args);
  const commits: Commit[] = [];
  for (const record of out.split(RECORD_SEP)) {
    const line = record.trim();
    if (!line) continue;
    const [hash, authorName, authorEmail, date, subject] = line.split(FIELD_SEP);
    if (!hash || !subject) continue;
    commits.push({ hash, authorName, authorEmail, date, subject });
  }
  return commits;
}

export async function getStats(cwd: string, opts: LogOptions): Promise<Stats> {
  const args = [
    "log",
    `--since=${opts.days}.days`,
    "--numstat",
    `--format=${RECORD_SEP}%H`,
  ];
  if (!opts.includeMerges) args.push("--no-merges");
  if (opts.authorEmail) args.push(`--author=${opts.authorEmail}`);

  const out = await runGit(cwd, args);
  let commits = 0;
  let insertions = 0;
  let deletions = 0;
  const files = new Set<string>();

  for (const record of out.split(RECORD_SEP)) {
    const lines = record.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    commits++;
    for (const line of lines.slice(1)) {
      // numstat: "<added>\t<deleted>\t<path>" — binary files use "-"
      const m = line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/);
      if (!m) continue;
      if (m[1] !== "-") insertions += parseInt(m[1], 10);
      if (m[2] !== "-") deletions += parseInt(m[2], 10);
      files.add(m[3]);
    }
  }

  return { commits, filesChanged: files.size, insertions, deletions };
}
