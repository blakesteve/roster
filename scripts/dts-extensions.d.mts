/** The declaration with every relative specifier given its extension. */
export function withExtensions(file: string, content: string, emitted: (path: string) => boolean): string;

/** The declarations among `files` that change, with their new text. */
export function addExtensions(files: Map<string, string>): Map<string, string>;
