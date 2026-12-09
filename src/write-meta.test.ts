import { describe, it, expect } from "vitest";
// @ts-expect-error — a build script, deliberately plain JS with no types.
import { buildMeta, verdict, vitestArgs } from "../scripts/write-meta.mjs";

/**
 * `dist/meta.json` is how the test count reaches a portfolio site's case
 * study, which renders it under the words "live · roster @ x.y.z". A wrong
 * field here does not fail anything — it publishes a confident, incorrect
 * number to a public page, which is precisely the failure the file was written
 * to end.
 *
 * The fixture is `vitest list --json`'s output, trimmed: one entry for each
 * test in each project and browser that collects it.
 */

const at = (file: string) => `/repo/src/${file}`;

/** Shaped like a real `vitest list --json` payload. */
const listed = [
  { name: "a deploy's details > names the release", file: at("discord-workflow.test.ts"), projectName: "unit" },
  /* `it.each`, expanded as the file is collected. */
  { name: "a deploy's details > still posts when deployments/1/statuses doesn't answer", file: at("discord-workflow.test.ts"), projectName: "unit" },
  { name: "a deploy's details > still posts when deployments/3/statuses doesn't answer", file: at("discord-workflow.test.ts"), projectName: "unit" },
  { name: "Default", file: at("Button.stories.tsx"), projectName: "storybook (chromium)" },
  /* One story in two engines: two tests, one file. */
  { name: "An Input Is 16 Px On Touch", file: at("field-text.touch.checks.stories.tsx"), projectName: "storybook-touch (chromium)" },
  { name: "An Input Is 16 Px On Touch", file: at("field-text.touch.checks.stories.tsx"), projectName: "storybook-touch (webkit)" },
];

const pkg = { version: "5.30.0" };

describe("the published meta", () => {
  it("counts every test collected, once for each project and browser", () => {
    /* As a run counts them: the touch check runs twice, so it's two. */
    expect(buildMeta(listed, pkg).tests).toBe(6);
  });

  it("counts each test file once, wherever it's collected", () => {
    expect(buildMeta(listed, pkg).testFiles).toBe(3);
  });

  it("carries the version the count belongs to", () => {
    /* Without it the consumer can't tell a fresh count from one published two
       minor versions ago, which is the state this replaced. */
    expect(buildMeta(listed, pkg)).toEqual({ version: "5.30.0", tests: 6, testFiles: 3 });
  });

  it("refuses to publish a zero", () => {
    /* A list that collected nothing is a list, not an error: a filter that
       matches no file writes `[]` and exits 0. Without this the page would
       read "live · 0 tests" and look authoritative doing it. */
    expect(() => buildMeta([], pkg)).toThrow("vitest list collected zero tests — refusing to publish a meta.json");
  });

  it("refuses when collecting failed and vitest wrote no list", () => {
    /* A file that throws as it loads: vitest prints the error and writes
       nothing. It exits 1 for that, but not for an unhandled error while
       collecting, so the missing list refuses on its own. */
    expect(() => buildMeta(null, pkg)).toThrow(
      "vitest list wrote no list: a test file failed to load, or collecting threw — refusing to write meta.json",
    );
  });
});

describe("the verdict", () => {
  it("refuses any exit but 0, whatever the list says", () => {
    expect(() => verdict(1, listed, pkg)).toThrow("vitest list exited 1 — refusing to write meta.json; its errors are above");
  });

  it("writes on an exit of 0", () => {
    expect(verdict(0, listed, pkg)).toEqual({ version: "5.30.0", tests: 6, testFiles: 3 });
  });

  it("refuses an exit of 0 with no list", () => {
    expect(() => verdict(0, null, pkg)).toThrow(/^vitest list wrote no list/);
  });
});

describe("the count", () => {
  it("lists every test without running one", () => {
    expect(vitestArgs("/tmp/list.json")).toEqual(["vitest", "list", "--json=/tmp/list.json"]);
  });
});
