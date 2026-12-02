import { readdir, readFile } from 'node:fs/promises';
import { basename, join, resolve, sep } from 'node:path';

import type { InfraResult } from '@ankhorage/contracts/infra';

import type { WorkersArtifact, WorkersArtifactSource } from '../../../../types/workers.js';

/** Read the built Worker entry and Static Assets directory from the local project tree. */
export function createFileArtifactSource(projectRoot: string): WorkersArtifactSource {
  return {
    readAsync: async (location) => {
      try {
        const entryPath = contained(projectRoot, location.entry);
        const assetsRoot = contained(projectRoot, location.assetsDirectory);
        const files = await listFilesAsync(assetsRoot);
        const assets = await Promise.all(
          files.map(async (file) => ({
            path: `/${file
              .slice(assetsRoot.length + 1)
              .split(sep)
              .join('/')}`,
            content: new Uint8Array(await readFile(file)),
          })),
        );
        const artifact: WorkersArtifact = {
          entryName: basename(entryPath),
          entry: new Uint8Array(await readFile(entryPath)),
          assets,
        };
        return { ok: true, value: artifact, diagnostics: [] };
      } catch {
        return unreadable();
      }
    },
  };
}

/** Resolve a project-relative path and refuse anything that escapes the project root. */
function contained(projectRoot: string, relativePath: string): string {
  const root = resolve(projectRoot);
  const target = resolve(root, relativePath);
  if (target !== root && !target.startsWith(`${root}${sep}`))
    throw new Error('Artifact path escapes the project root.');
  return target;
}

/** List every regular file below a directory in a deterministic order. */
async function listFilesAsync(directory: string): Promise<readonly string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries
      .toSorted((left, right) => left.name.localeCompare(right.name))
      .map((entry) =>
        entry.isDirectory()
          ? listFilesAsync(join(directory, entry.name))
          : Promise.resolve(entry.isFile() ? [join(directory, entry.name)] : []),
      ),
  );
  return nested.flat();
}

/** Return a stable sanitized artifact failure. */
function unreadable(): InfraResult<never> {
  return {
    ok: false,
    diagnostics: [
      {
        severity: 'error',
        code: 'workers-artifact-unreadable',
        message: 'The built Worker entry or static assets directory could not be read.',
      },
    ],
  };
}
