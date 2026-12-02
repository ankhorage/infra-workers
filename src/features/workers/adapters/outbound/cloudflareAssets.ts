import { createHash } from 'node:crypto';
import { extname } from 'node:path';

import type { InfraResult } from '@ankhorage/contracts/infra';

import type { WorkersAsset, WorkersControlPlaneRequest } from '../../../../types/workers.js';
import {
  type FetchLike,
  invalidResponse,
  isRecord,
  resultAsync,
  scriptPath,
} from './cloudflareHttp.js';

const MIME: Readonly<Record<string, string>> = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  '.woff2': 'font/woff2',
};

/** Register the asset manifest, upload only requested hash buckets, and return the completion token. */
export async function uploadAssetsAsync(
  fetcher: FetchLike,
  request: WorkersControlPlaneRequest & { readonly name: string },
  assets: readonly WorkersAsset[],
): Promise<InfraResult<string>> {
  const hashed = assets.map((asset) => ({ asset, hash: hashAsset(asset) }));
  const manifest = Object.fromEntries(
    hashed.map(({ asset, hash }) => [asset.path, { hash, size: asset.content.byteLength }]),
  );
  const session = await resultAsync(
    fetcher,
    request,
    `${scriptPath(request, request.name)}/assets-upload-session`,
    'POST',
    { manifest },
  );
  if (!session.ok) return session;
  const jwt = isRecord(session.value) ? session.value.jwt : undefined;
  const buckets = isRecord(session.value) ? session.value.buckets : undefined;
  if (typeof jwt !== 'string' || !Array.isArray(buckets)) return invalidResponse();
  if (buckets.length === 0) return { ok: true, value: jwt, diagnostics: [] };
  const byHash = new Map(hashed.map(({ asset, hash }) => [hash, asset]));
  return uploadBucketsAsync(fetcher, request, jwt, buckets, byHash);
}

/** Upload buckets sequentially so the final response yields the completion token. */
async function uploadBucketsAsync(
  fetcher: FetchLike,
  request: WorkersControlPlaneRequest,
  uploadToken: string,
  buckets: readonly unknown[],
  byHash: ReadonlyMap<string, WorkersAsset>,
): Promise<InfraResult<string>> {
  const [bucket, ...rest] = buckets;
  const hashes = Array.isArray(bucket) && bucket.every((item) => typeof item === 'string');
  if (!hashes) return invalidResponse();
  const form = new FormData();
  for (const hash of bucket as readonly string[]) {
    const asset = byHash.get(hash);
    if (asset === undefined) return invalidResponse();
    form.set(
      hash,
      new Blob([Buffer.from(asset.content).toString('base64')], { type: mimeOf(asset.path) }),
      hash,
    );
  }
  const uploaded = await resultAsync(
    fetcher,
    { ...request, token: uploadToken },
    `/accounts/${encodeURIComponent(request.accountId)}/workers/assets/upload?base64=true`,
    'POST',
    form,
  );
  if (!uploaded.ok) return uploaded;
  if (rest.length > 0) return uploadBucketsAsync(fetcher, request, uploadToken, rest, byHash);
  const jwt = isRecord(uploaded.value) ? uploaded.value.jwt : undefined;
  return typeof jwt === 'string' ? { ok: true, value: jwt, diagnostics: [] } : invalidResponse();
}

/** Hash content plus extension into the 32-hex identifier Cloudflare matches across uploads. */
function hashAsset(asset: WorkersAsset): string {
  return createHash('sha256')
    .update(Buffer.from(asset.content).toString('base64') + extname(asset.path).slice(1))
    .digest('hex')
    .slice(0, 32);
}

/** Resolve a stable content type for one asset path. */
function mimeOf(path: string): string {
  return MIME[extname(path).toLowerCase()] ?? 'application/octet-stream';
}
