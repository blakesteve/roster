import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { versionOnly } from "../scripts/release-only.mjs";

/**
 * The decision behind scripts/release-only.mjs, which lets CI's Storybook job
 * skip its suite on a pull request that changes nothing but the version. Built
 * from the repo's own package.json and package-lock.json, and a release's
 * change to them: the root `version` of each and the lockfile's
 * `packages[""].version`.
 */
const ROOT = join(__dirname, "..");
const read = (file: string) => JSON.parse(readFileSync(join(ROOT, file), "utf8"));
const FILES = ["package.json", "package-lock.json"];

/* The two files as they are, and as a release to 99.0.0 leaves them. */
function release() {
  const before = { "package.json": read("package.json"), "package-lock.json": read("package-lock.json") };
  const after = structuredClone(before);
  after["package.json"].version = "99.0.0";
  after["package-lock.json"].version = "99.0.0";
  after["package-lock.json"].packages[""].version = "99.0.0";
  return { before, after };
}

describe("a version-only pull request", () => {
  it("skips: a release's change to both files", () => {
    const { before, after } = release();
    const got = versionOnly({ files: FILES, before, after });
    expect(got.skip, got.reason).toBe(true);
    expect(got.reason).toMatch(/only the version \(.+ to 99\.0\.0\)/);
  });

  it("runs: the version and a dependency", () => {
    const { before, after } = release();
    after["package.json"].devDependencies = { ...after["package.json"].devDependencies, "left-pad": "^1.3.0" };
    expect(versionOnly({ files: FILES, before, after })).toEqual({ skip: false, reason: "package.json changes more than its version" });
  });

  it("runs: the version and a dependency in the lockfile alone", () => {
    const { before, after } = release();
    const lock = after["package-lock.json"];
    lock.packages["node_modules/react"] = { ...lock.packages["node_modules/react"], version: "0.0.1" };
    expect(versionOnly({ files: FILES, before, after })).toEqual({ skip: false, reason: "package-lock.json changes more than its version" });
  });

  it("runs: the version and any other file", () => {
    const { before, after } = release();
    expect(versionOnly({ files: [...FILES, "src/index.ts"], before, after })).toEqual({ skip: false, reason: "it changes src/index.ts" });
  });

  it("runs: package.json changed outside its version, with the version unchanged", () => {
    const { before } = release();
    const after = structuredClone(before);
    after["package.json"].scripts = { ...after["package.json"].scripts, extra: "true" };
    expect(versionOnly({ files: ["package.json"], before, after })).toEqual({ skip: false, reason: "package.json changes more than its version" });
  });

  it("runs: a version field anywhere but the root, such as a nested package's", () => {
    const { before } = release();
    const after = structuredClone(before);
    after["package-lock.json"].packages["node_modules/react"] = { ...after["package-lock.json"].packages["node_modules/react"], version: "0.0.1" };
    expect(versionOnly({ files: ["package-lock.json"], before, after }).skip).toBe(false);
  });

  it("runs: a versioned file added or removed, or an empty diff", () => {
    const { before, after } = release();
    expect(versionOnly({ files: FILES, before: { ...before, "package-lock.json": undefined }, after }).skip).toBe(false);
    expect(versionOnly({ files: [], before, after }).skip).toBe(false);
  });

  it("skips: one file's version alone", () => {
    const { before } = release();
    const after = structuredClone(before);
    after["package.json"].version = "99.0.0";
    expect(versionOnly({ files: ["package.json"], before, after }).skip).toBe(true);
  });
});
