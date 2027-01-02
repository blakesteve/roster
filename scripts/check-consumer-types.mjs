/**
 * Fails the build if the published types stop resolving for a consumer.
 *
 * Type-checks scripts/consumer-types/consumer.mts against the built `dist`
 * twice: under `nodenext`, where TypeScript reads the declarations as ES
 * modules and every relative import must name its file, and under `bundler`,
 * which is what the apps that use Roster run. `skipLibCheck` is off, so the
 * declarations themselves are checked too, not only what the consumer sees.
 *
 * Nothing else here would notice. The source is checked under `bundler`,
 * where an extensionless import resolves, so the build was green while a
 * `nodenext` consumer lost every `export *` in the entries and got `any` for
 * the named re-exports. See scripts/dts-extensions.mjs.
 *
 * The fixture's lines marked TS2322 must fail with exactly that code, and
 * nothing else may fail: a name that resolves to `any` passes a probe, so a
 * missing error is as much a failure as an extra one.
 */
import ts from "typescript";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const FIXTURE = resolve("scripts/consumer-types/consumer.mts");
const ENTRIES = ["dist/index.d.ts", "dist/data-table.d.ts", "dist/utils.d.ts"];

const MODES = {
  nodenext: { module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext },
  bundler: { module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler },
};

/*
 * Errors in another package's declarations, which no change here can fix and
 * which a consumer with `skipLibCheck` off gets whether or not Roster is
 * installed. Each is matched by file and code, so anything new still fails.
 *
 * goober, which react-hot-toast's types import, is `"type": "module"` and
 * declares itself with `export =`, which an ES module can't. A fixture that
 * imports react-hot-toast alone gets the same error in both modes.
 */
const FOREIGN = [{ file: /\/node_modules\/goober\/goober\.d\.ts$/, code: 1203 }];
const foreign = (d) => FOREIGN.some(({ file, code }) => d.code === code && file.test(d.file?.fileName ?? ""));

const missing = ENTRIES.filter((entry) => !existsSync(entry));
if (missing.length) {
  console.error(`[check-consumer-types] ${missing.join(", ")} not found — run the build first.`);
  process.exit(1);
}

/* 1-based line numbers the fixture marks as failing with TS2322. */
const expected = readFileSync(FIXTURE, "utf8")
  .split("\n")
  .flatMap((line, i) => (/\/\/ TS2322$/.test(line) ? [i + 1] : []));

const describe = (d) => {
  const text = ts.flattenDiagnosticMessageText(d.messageText, "\n");
  if (!d.file || d.start === undefined) return `TS${d.code}: ${text}`;
  const { line, character } = d.file.getLineAndCharacterOfPosition(d.start);
  return `${d.file.fileName}(${line + 1},${character + 1}): TS${d.code}: ${text}`;
};

let failed = false;
for (const [mode, resolution] of Object.entries(MODES)) {
  const program = ts.createProgram([FIXTURE], {
    ...resolution,
    target: ts.ScriptTarget.ES2022,
    lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
    types: [],
    strict: true,
    noEmit: true,
    skipLibCheck: false,
  });
  const diagnostics = ts.getPreEmitDiagnostics(program).filter((d) => !foreign(d));
  const hit = new Set();
  const unexpected = diagnostics.filter((d) => {
    if (d.code !== 2322 || d.file?.fileName !== FIXTURE || d.start === undefined) return true;
    const line = d.file.getLineAndCharacterOfPosition(d.start).line + 1;
    if (!expected.includes(line)) return true;
    hit.add(line);
    return false;
  });
  const silent = expected.filter((line) => !hit.has(line));
  if (unexpected.length || silent.length) {
    failed = true;
    console.error(`[check-consumer-types] ${mode}: the published types do not resolve as a consumer sees them`);
    for (const d of unexpected) console.error(`  unexpected ${describe(d)}`);
    for (const line of silent) console.error(`  no TS2322 at ${FIXTURE}:${line}, so that name came through as any`);
  } else {
    console.log(`✓ ${mode}: all three entries resolve, with ${expected.length} probes failing as they should`);
  }
}
/* Not process.exit: into a pipe that can cut off the report above it. */
if (failed) process.exitCode = 1;
