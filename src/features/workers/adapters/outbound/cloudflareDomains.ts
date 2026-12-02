import type { InfraResult } from '@ankhorage/contracts/infra';

import type { WorkersControlPlaneRequest } from '../../../../types/workers.js';
import {
  emptyAsync,
  failure,
  type FetchLike,
  invalidResponse,
  isRecord,
  type Json,
  resultAsync,
  scriptPath,
} from './cloudflareHttp.js';

/** List declared Cron Trigger expressions. */
export async function listCronsAsync(
  fetcher: FetchLike,
  request: WorkersControlPlaneRequest,
  name: string,
): Promise<InfraResult<readonly string[]>> {
  const result = await resultAsync(
    fetcher,
    request,
    `${scriptPath(request, name)}/schedules`,
    'GET',
  );
  if (!result.ok) return result;
  const schedules = isRecord(result.value) ? result.value.schedules : undefined;
  return Array.isArray(schedules) &&
    schedules.every((item) => isRecord(item) && typeof item.cron === 'string')
    ? {
        ok: true,
        value: schedules.map((item) => String((item as Json).cron)),
        diagnostics: [],
      }
    : invalidResponse();
}

/** Attach a custom domain in the zone that owns the hostname. */
export async function attachDomainAsync(
  fetcher: FetchLike,
  request: WorkersControlPlaneRequest & { readonly name: string; readonly hostname: string },
): Promise<InfraResult<null>> {
  const zones = await resultAsync(
    fetcher,
    request,
    `/zones?account.id=${encodeURIComponent(request.accountId)}&per_page=50`,
    'GET',
  );
  if (!zones.ok) return zones;
  const zone = Array.isArray(zones.value)
    ? zones.value
        .filter(
          (item): item is { readonly id: string; readonly name: string } =>
            isRecord(item) && typeof item.id === 'string' && typeof item.name === 'string',
        )
        .filter(
          (item) => request.hostname === item.name || request.hostname.endsWith(`.${item.name}`),
        )
        .toSorted((left, right) => right.name.length - left.name.length)[0]
    : undefined;
  if (zone === undefined)
    return failure('workers-zone-not-found', 'No Cloudflare zone matches the declared domain.');
  return emptyAsync(
    fetcher,
    request,
    `/accounts/${encodeURIComponent(request.accountId)}/workers/domains`,
    'PUT',
    {
      environment: 'production',
      hostname: request.hostname,
      service: request.name,
      zone_id: zone.id,
    },
  );
}

/** Remove the custom domain binding that points at this Worker. */
export async function detachDomainAsync(
  fetcher: FetchLike,
  request: WorkersControlPlaneRequest & { readonly name: string; readonly hostname: string },
): Promise<InfraResult<null>> {
  const ids = await domainIdsAsync(fetcher, request, request);
  if (!ids.ok) return ids;
  for (const id of ids.value) {
    const removed = await emptyAsync(
      fetcher,
      request,
      `/accounts/${encodeURIComponent(request.accountId)}/workers/domains/${encodeURIComponent(id)}`,
      'DELETE',
    );
    if (!removed.ok) return removed;
  }
  return { ok: true, value: null, diagnostics: [] };
}

/** Find domain binding ids for one hostname served by one Worker. */
export async function domainIdsAsync(
  fetcher: FetchLike,
  request: WorkersControlPlaneRequest,
  filter: { readonly name: string; readonly hostname: string },
): Promise<InfraResult<readonly string[]>> {
  const result = await resultAsync(
    fetcher,
    request,
    `/accounts/${encodeURIComponent(request.accountId)}/workers/domains?hostname=${encodeURIComponent(filter.hostname)}&service=${encodeURIComponent(filter.name)}`,
    'GET',
  );
  if (!result.ok) return result;
  return Array.isArray(result.value) &&
    result.value.every((item) => isRecord(item) && typeof item.id === 'string')
    ? { ok: true, value: result.value.map((item) => String((item as Json).id)), diagnostics: [] }
    : invalidResponse();
}

/** Reduce a list result to presence. */
export function hasAny(result: InfraResult<readonly string[]>): InfraResult<boolean> {
  return result.ok ? { ok: true, value: result.value.length > 0, diagnostics: [] } : result;
}
