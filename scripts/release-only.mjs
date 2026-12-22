/**
 * Whether a pull request changes nothing but the version, so CI's Storybook
 * job can skip its suite.
 *
 * A release PR (`npm version X --no-git-tag-version`) changes the root
 * `version` of package.json and of package-lock.json and the lockfile's
 * `packages[""].version`, and nothing else. Nothing in the Storybook suite
 * reads a version number, and it took 20 minutes and more on each release.
 * Any other change, in those two files or in any other, runs the suite.
 *
 * Compared as JSON, not as lines: each file is parsed at both commits, its
 * version fields taken out, and what's left must be equal.
 *
 * Run in CI as `node scripts/release-only.mjs <base> <head>`: it says which
 * way it went and why, and writes `skip=true` or `skip=false` to the step's
 * outputs. Any failure to read a commit or a file runs the suite.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";

const VERSIONED = ["package.json", "package-lock.json"];

/* A copy of a manifest or lockfile with its version fields taken out. */
function withoutVersion(file, json) {
  const copy = structuredClone(json);
  delete copy.version;
  if (file === "package-lock.json" && copy.packages?.[""]) delete copy.packages[""].version;
  return copy;
}

/**
 * The decision, given the paths the PR changes and each versioned file's
 * parsed JSON before and after (`undefined` where the file isn't there).
 * Returns whether to skip, and the reason, for the log.
 */
export function versionOnly({ files, before, after }) {
  if (files.length === 0) return { skip: false, reason: "the diff lists no files" };
  const others = files.filter((f) => !VERSIONED.includes(f));
  if (others.length > 0) return { skip: false, reason: `it changes ${others.join(", ")}` };
  for (const file of files) {
    if (before[file] === undefined || after[file] === undefined) return { skip: false, reason: `${file} is added or removed` };
    if (!isDeepStrictEqual(withoutVersion(file, before[file]), withoutVersion(file, after[file]))) {
      return { skip: false, reason: `${file} changes more than its version` };
    }
  }
  const from = before["package.json"]?.version ?? before["package-lock.json"]?.version;
  const to = after["package.json"]?.version ?? after["package-lock.json"]?.version;
  return { skip: true, reason: `it changes only the version (${from} to ${to}) in ${files.join(" and ")}` };
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
}

function jsonAt(ref, file) {
  try {
    return JSON.parse(git("show", `${ref}:${file}`));
  } catch {
    return undefined;
  }
}

function decide(base, head) {
  try {
    const files = git("diff", "--name-only", base, head).split("\n").filter(Boolean);
    const before = Object.fromEntries(VERSIONED.map((f) => [f, jsonAt(base, f)]));
    const after = Object.fromEntries(VERSIONED.map((f) => [f, jsonAt(head, f)]));
    return versionOnly({ files, before, after });
  } catch (error) {
    return { skip: false, reason: `the diff couldn't be read (${error.message.split("\n")[0]})` };
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [base = "HEAD^1", head = "HEAD"] = process.argv.slice(2);
  const { skip, reason } = decide(base, head);
  console.log(`Storybook suite ${skip ? "skipped" : "runs"}: ${reason}.`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `skip=${skip}\n`);
}
