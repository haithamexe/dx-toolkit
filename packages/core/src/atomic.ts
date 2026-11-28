import { writeFileAtomic as kitWriteFileAtomic } from "@haithamexe/plainkit/fs";

/**
 * Writes a file so a reader (another dx process, an AI tool's MCP server, a crash half-way) sees
 * either all of the old text or all of the new, never part of it. The work is plainkit's; dx's
 * default is to write in place when Windows keeps refusing the rename (`direct`), and
 * `direct: false` throws instead, for callers that would rather skip than risk the in-place write.
 */
export function writeFileAtomic(file: string, data: string | Uint8Array, options: { mode?: number; direct?: boolean } = {}): void {
  kitWriteFileAtomic(file, data, { direct: true, ...options });
}
