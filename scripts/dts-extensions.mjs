/**
 * Gives every relative specifier in the emitted declarations a file extension.
 *
 * The package is `"type": "module"`, so under `moduleResolution` `node16` or
 * `nodenext` TypeScript reads every `.d.ts` in it as an ES module, and an ES
 * module's relative import has to name its file. `vite-plugin-dts` copies the
 * specifiers from `src` as written, which is extensionless, because the source
 * is checked under `bundler`. A consumer on `nodenext` then lost every
 * `export *` in the entries without a word, and named re-exports such as `cn`
 * quietly became `any`.
 *
 * Neither tool has a setting for it. `vite-plugin-dts` rewrites aliases, not
 * relative paths, and `tsc`'s `rewriteRelativeImportExtensions` only turns a
 * written `.ts` into `.js`, which would mean rewriting every import in `src`.
 * So this runs from the plugin's `afterBuild` hook, over the files it wrote.
 *
 * Each specifier is resolved against those files, not guessed: `./Avatar`
 * becomes `./Avatar.js` when `Avatar.d.ts` was emitted, and `./hooks` becomes
 * `./hooks/index.js` when it names a folder with an `index.d.ts`. One that
 * names neither fails the build, since shipping it would hand the consumer the
 * same silent `any`. `.js` is what every resolution mode maps back to `.d.ts`,
 * `bundler` and the older `node` included.
 *
 * Specifiers are read off the syntax tree, so an import written in a doc
 * comment is left alone.
 */
import ts from "typescript";
import { dirname, resolve } from "node:path";

/** Forward slashes, as `vite-plugin-dts` keys its emitted files. */
const slash = (path) => path.replaceAll("\\", "/");

const RELATIVE = /^\.\.?(\/|$)/;
const HAS_EXTENSION = /\.(c|m)?js$|\.json$/;

/** Every module specifier string literal in a declaration file. */
function specifiers(file, content) {
  const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
  const found = [];
  const visit = (node) => {
    let literal;
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      literal = node.moduleSpecifier;
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      literal = node.argument.literal;
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      literal = node.moduleReference.expression;
    } else if (ts.isModuleDeclaration(node) && ts.isStringLiteral(node.name)) {
      literal = node.name;
    }
    if (literal && ts.isStringLiteral(literal)) found.push(literal);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found.map((literal) => ({
    text: literal.text,
    /* Inside the quotes. */
    start: literal.getStart(source) + 1,
    end: literal.getEnd() - 1,
  }));
}

/**
 * The declaration with every relative specifier given its extension.
 *
 * @param {string} file the declaration's path
 * @param {string} content its text
 * @param {(path: string) => boolean} emitted whether a declaration was written at that path
 */
export function withExtensions(file, content, emitted) {
  const edits = [];
  for (const { text, start, end } of specifiers(file, content)) {
    if (!RELATIVE.test(text) || HAS_EXTENSION.test(text)) continue;
    const target = slash(resolve(dirname(file), text));
    let next;
    if (emitted(`${target}.d.ts`)) next = `${text}.js`;
    else if (emitted(`${target}/index.d.ts`)) next = `${text.replace(/\/$/, "")}/index.js`;
    else throw new Error(`[dts-extensions] ${file}: '${text}' names no emitted declaration`);
    edits.push({ start, end, next });
  }
  let out = content;
  for (const { start, end, next } of edits.reverse()) out = out.slice(0, start) + next + out.slice(end);
  return out;
}

/**
 * The declarations among `files` that change, with their new text.
 *
 * @param {Map<string, string>} files every emitted file, path to content
 * @returns {Map<string, string>}
 */
export function addExtensions(files) {
  const paths = new Set([...files.keys()].map(slash));
  const changed = new Map();
  for (const [file, content] of files) {
    if (!file.endsWith(".d.ts")) continue;
    const next = withExtensions(slash(file), content, (path) => paths.has(path));
    if (next !== content) changed.set(file, next);
  }
  return changed;
}
