/**
 * Writes `dist/meta.json` so consumers can report facts about this library that
 * are not derivable from what it ships.
 *
 * A portfolio site's case study reads the installed package for everything it can:
 * the version from `package.json`, the component count by parsing the exports
 * out of `dist/*.d.ts`. The test count has no such source — `files` is `["dist"]`,
 * so the suite never leaves this repo, and the number was a hand-typed literal
 * that drifted two minor versions behind before anyone noticed it sitting next
 * to a live one.
 *
 * The count has to come from vitest rather than from counting `it(` in the
 * source: `it.each` expands as the file is collected, so a static count is
 * wrong by however many table-driven cases the suite has, which here is dozens.
 *
 * It comes from `vitest list`, which collects every test in every project and
 * browser, each `it.each` case included, and runs none of them. Through 5.30.0
 * it came from a whole `vitest run`, with a retry, and a release's `prepack`
 * took 13 or 14 minutes, nearly all of it for one number the release PR's CI
 * had already earned on the same commit. The list gives the same number:
 * 3,555 tests in 273 files on 5.30.0's commit, as that release's run
 * published. A test skipped where it's declared, `.skip`, `.todo` or
 * `skipIf`, is left out of both. One that skipped itself while running, with `ctx.skip()`, would be
 * counted here and not by a run; 5.30.0 had none, which is why they agree.
 *
 * Whether the tests pass isn't this file's question. The release PR's CI runs
 * every project on the commit being published, as it does on every pull
 * request, and that's the pass gate, as it is for every change. Through 5.30.0
 * this file held that a published count must never come from a failed run,
 * and ran the whole suite a second time, after CI, to make sure.
 *
 * What it does guard is the number. A list that fails writes nothing: a file
 * that throws as it loads, or a describe that throws while it's collected,
 * makes vitest print the error, write no list and exit 1. Any exit but 0
 * refuses, and so does a missing list on its own, since vitest's path for an
 * unhandled error during collection sets no exit code. So does a list of zero
 * tests, which is what a filter that matches nothing writes, with an exit of
 * 0, and which would read as an authoritative "0 tests". Then `prepack` exits
 * non-zero and the pack stops, with no `meta.json`.
 *
 * Runs from `prepack`, not from `build`. Listing starts both browsers and
 * loads every story, a minute and a half on a quiet machine and three or more
 * on a busy one, and the only moment this number has to be right is the
 * moment the tarball is built.
 *
 * `prepack` rather than `prepublishOnly`, which was the first attempt and
 * shipped 4.6.1 without the file. `prepublishOnly` fires only on `npm publish`,
 * so there is no way to check its output short of publishing — which is how a
 * version went out with the writer wired up and never run. `prepack` runs for
 * `npm pack` too, so `tar -tzf` on a local tarball answers the question before
 * anyone publishes anything.
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";

/**
 * The whole of the count, separated from running vitest so it can be tested
 * against a fixture. Getting a field wrong here publishes a number to a public
 * page, which is the failure this file exists to prevent, so it is worth
 * pinning.
 *
 * `list` is what `vitest list --json` wrote: one entry for each test in each
 * project and browser that collects it, or `null` where it wrote nothing.
 */
export function buildMeta(list, pkg) {
  if (!Array.isArray(list)) {
    throw new Error(
      "vitest list wrote no list: a test file failed to load, or collecting threw — refusing to write meta.json",
    );
  }

  /* A test is counted once for each project and browser that runs it, as a
     run counts it: the touch checks run in Chromium and WebKit, so each is
     two. A file is counted once, wherever it's collected. */
  const meta = {
    version: pkg.version,
    tests: list.length,
    testFiles: new Set(list.map((test) => test.file)).size,
  };

  if (!meta.tests) {
    throw new Error(
      "vitest list collected zero tests — refusing to publish a meta.json " +
        "that would make the library look untested.",
    );
  }

  return meta;
}

/** The list's verdict: any exit but 0 refuses, whatever it wrote. */
export function verdict(exit, list, pkg) {
  if (exit !== 0) throw new Error(`vitest list exited ${exit} — refusing to write meta.json; its errors are above`);
  return buildMeta(list, pkg);
}

/** Every test in every project, collected and not run, as JSON in `report`. */
export function vitestArgs(report) {
  return ["vitest", "list", `--json=${report}`];
}

/**
 * Guarded so a test can import `buildMeta` without this running vitest inside
 * vitest.
 */
function main() {
  const scratch = mkdtempSync(join(tmpdir(), "roster-meta-"));
  const report = join(scratch, "list.json");
  /* No meta.json survives a list that doesn't earn one. */
  rmSync("dist/meta.json", { force: true });

  try {
    let exit = 0;
    try {
      /* vitest's errors go to stderr, so they show; the list goes to the file. */
      execFileSync("npx", vitestArgs(report), { stdio: ["ignore", "ignore", "inherit"] });
    } catch (error) {
      exit = typeof error.status === "number" ? error.status : 1;
    }
    const list = existsSync(report) ? JSON.parse(readFileSync(report, "utf8")) : null;
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    const meta = verdict(exit, list, pkg);

    writeFileSync("dist/meta.json", JSON.stringify(meta, null, 2) + "\n");
    console.log(`✓ dist/meta.json — ${meta.tests} tests across ${meta.testFiles} files @ ${meta.version}`);
  } catch (error) {
    console.error(`✗ ${error.message}`);
    process.exitCode = 1;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/* `process.argv[1]` is undefined under `node -e` and in some test runners, so
   it is checked before use rather than after a crash. */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
