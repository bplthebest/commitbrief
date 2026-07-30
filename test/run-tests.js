// Minimal test runner for the pure summarizer core. Run: npm test
const assert = require("assert");
const { parseSubject, buildBrief } = require("../out/summarize");

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    console.error(`  ✗ ${name}\n    ${e.message}`);
    process.exitCode = 1;
  }
}

console.log("parseSubject");

test("conventional feat with scope", () => {
  const p = parseSubject("feat(auth): add refresh token rotation");
  assert.equal(p.bucket, "Features");
  assert.equal(p.scope, "auth");
  assert.equal(p.description, "Add refresh token rotation");
  assert.equal(p.breaking, false);
});

test("breaking change marker", () => {
  const p = parseSubject("feat(api)!: drop v1 endpoints");
  assert.equal(p.breaking, true);
  assert.equal(p.bucket, "Features");
});

test("conventional fix, no scope, trailing period stripped", () => {
  const p = parseSubject("fix: handle empty git log.");
  assert.equal(p.bucket, "Fixes");
  assert.equal(p.scope, null);
  assert.equal(p.description, "Handle empty git log");
});

test("non-conventional fix keyword", () => {
  const p = parseSubject("fixed crash when repo has no remote");
  assert.equal(p.bucket, "Fixes");
});

test("non-conventional add keyword → Features", () => {
  const p = parseSubject("Add dark mode toggle");
  assert.equal(p.bucket, "Features");
});

test("refactor keyword", () => {
  const p = parseSubject("clean up parser internals");
  assert.equal(p.bucket, "Refactoring");
});

test("dependency bump → Build & CI", () => {
  const p = parseSubject("Bump lodash from 4.17.20 to 4.17.21");
  assert.equal(p.bucket, "Build & CI");
});

test("unknown subject → Other", () => {
  const p = parseSubject("WIP stuff");
  assert.equal(p.bucket, "Other");
});

test("ticket ref moved to end", () => {
  const p = parseSubject("[PROJ-42] add export button");
  assert.equal(p.description, "Add export button (PROJ-42)");
  assert.equal(p.bucket, "Features");
});

test("chore type → Build & CI", () => {
  const p = parseSubject("chore: update CI cache key");
  assert.equal(p.bucket, "Build & CI");
});

console.log("buildBrief");

const mk = (subject) => ({
  hash: "abc123",
  authorName: "Biswa",
  authorEmail: "b@example.com",
  date: "2026-07-28T10:00:00+05:30",
  subject,
});

test("groups, dedupes, and orders buckets", () => {
  const md = buildBrief(
    [
      mk("feat(auth): add SSO login"),
      mk("feat(auth): add SSO login"), // dupe
      mk("fix: correct token expiry check"),
      mk("docs: update README"),
    ],
    { repoName: "demo", sinceLabel: "last 7 days", now: new Date("2026-07-29T00:00:00Z") }
  );
  assert.ok(md.includes("# Status update — demo (last 7 days)"));
  assert.ok(md.indexOf("## Features") < md.indexOf("## Fixes"));
  assert.ok(md.indexOf("## Fixes") < md.indexOf("## Docs"));
  assert.equal(md.match(/Add SSO login/g).length, 1, "dupes collapsed");
  assert.ok(md.includes("**auth:** Add SSO login"));
});

test("stats line rendered", () => {
  const md = buildBrief([mk("fix: x")], {
    repoName: "demo",
    sinceLabel: "last 7 days",
    stats: { commits: 5, filesChanged: 12, insertions: 340, deletions: 80 },
    now: new Date("2026-07-29T00:00:00Z"),
  });
  assert.ok(md.includes("**5 commits** · 12 files changed · +340 / −80 lines"));
});

test("breaking changes surfaced at top", () => {
  const md = buildBrief([mk("feat(api)!: drop v1 endpoints"), mk("fix: y")], {
    repoName: "demo",
    sinceLabel: "last 7 days",
    now: new Date("2026-07-29T00:00:00Z"),
  });
  assert.ok(md.indexOf("Breaking changes") < md.indexOf("## Features"));
});

test("empty commit list", () => {
  const md = buildBrief([], {
    repoName: "demo",
    sinceLabel: "last 7 days",
    now: new Date("2026-07-29T00:00:00Z"),
  });
  assert.ok(md.includes("No commits found"));
});

console.log(`\n${passed} tests passed${process.exitCode ? ", with failures" : ""}`);
