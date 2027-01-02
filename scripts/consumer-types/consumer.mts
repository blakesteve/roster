/*
 * A consumer of the published types, checked by scripts/check-consumer-types.mjs
 * under nodenext and under bundler against the built `dist`.
 *
 * It reaches the package by its own name, which TypeScript resolves through
 * `exports` in package.json as it would from an app's node_modules.
 *
 * A line marked TS2322 must fail with exactly that error and every other line
 * must pass. The probes fail only when the names really resolve: a name that
 * comes through as `any` is assignable to `symbol` and would pass.
 */
import { Avatar, avatarVariants, FileUploadRejection, KEY_FOCUS, useKeyFocus } from "@blakesteve/roster";
import { DataTable } from "@blakesteve/roster/data-table";
import { cn } from "@blakesteve/roster/utils";

type IsAny<T> = 0 extends 1 & T ? true : false;

export const avatar: IsAny<typeof Avatar> = false;
export const variants: IsAny<typeof avatarVariants> = false;
export const table: IsAny<typeof DataTable> = false;
export const rejection: IsAny<typeof FileUploadRejection> = false;
export const keyFocus: IsAny<typeof KEY_FOCUS> = false;
export const keyFocusHook: IsAny<typeof useKeyFocus> = false;
export const classNames: IsAny<typeof cn> = false;

export const probe1: symbol = FileUploadRejection; // TS2322
export const probe2: symbol = cn; // TS2322
