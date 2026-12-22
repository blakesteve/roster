/** Whether a pull request changes nothing but the version, and why, for the log. */
export function versionOnly(diff: {
  files: string[];
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}): { skip: boolean; reason: string };
