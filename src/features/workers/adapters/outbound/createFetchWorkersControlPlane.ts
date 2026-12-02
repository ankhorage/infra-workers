import type { InfraResult } from '@ankhorage/contracts/infra';

import type {
  WorkersControlPlane,
  WorkersControlPlaneRequest,
  WorkersDeployRequest,
} from '../../../../types/workers.js';
import { uploadAssetsAsync } from './cloudflareAssets.js';
import {
  attachDomainAsync,
  detachDomainAsync,
  domainIdsAsync,
  hasAny,
  listCronsAsync,
} from './cloudflareDomains.js';
import {
  emptyAsync,
  type FetchLike,
  invalidResponse,
  isRecord,
  resultAsync,
  scriptPath,
  sendAsync,
} from './cloudflareHttp.js';

/** Create the documented Cloudflare API adapter without exposing response bodies or credentials. */
export function createFetchWorkersControlPlane(fetcher: FetchLike = fetch): WorkersControlPlane {
  return {
    scriptExistsAsync: (request) => scriptExistsAsync(fetcher, request, request.name),
    deployAsync: (request) => deployAsync(fetcher, request),
    deleteScriptAsync: (request) =>
      emptyAsync(fetcher, request, `${scriptPath(request, request.name)}?force=true`, 'DELETE'),
    listCronsAsync: (request) => listCronsAsync(fetcher, request, request.name),
    setCronsAsync: (request) =>
      emptyAsync(
        fetcher,
        request,
        `${scriptPath(request, request.name)}/schedules`,
        'PUT',
        request.crons.map((cron) => ({ cron })),
      ),
    domainAttachedAsync: (request) => domainIdsAsync(fetcher, request, request).then(hasAny),
    attachDomainAsync: (request) => attachDomainAsync(fetcher, request),
    detachDomainAsync: (request) => detachDomainAsync(fetcher, request),
  };
}

/** Report whether a script exists by listing account scripts. */
async function scriptExistsAsync(
  fetcher: FetchLike,
  request: WorkersControlPlaneRequest,
  name: string,
): Promise<InfraResult<boolean>> {
  const result = await resultAsync(
    fetcher,
    request,
    `/accounts/${encodeURIComponent(request.accountId)}/workers/scripts`,
    'GET',
  );
  if (!result.ok) return result;
  return Array.isArray(result.value)
    ? {
        ok: true,
        value: result.value.some((script) => isRecord(script) && script.id === name),
        diagnostics: [],
      }
    : invalidResponse();
}

/** Upload static assets, then deploy the Worker module with the completion token and bindings. */
async function deployAsync(
  fetcher: FetchLike,
  request: WorkersDeployRequest,
): Promise<InfraResult<null>> {
  const assets = await uploadAssetsAsync(fetcher, request, request.artifact.assets);
  if (!assets.ok) return assets;
  const metadata = {
    main_module: request.artifact.entryName,
    compatibility_date: request.compatibilityDate,
    assets: {
      jwt: assets.value,
      config: {
        run_worker_first: request.apiRoutes,
        not_found_handling: 'single-page-application',
      },
    },
    bindings: request.bindings.map((binding) => ({
      type: binding.type,
      name: binding.name,
      text: binding.text,
    })),
  };
  const form = new FormData();
  form.set('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.set(
    request.artifact.entryName,
    new Blob([Buffer.from(request.artifact.entry)], { type: 'application/javascript+module' }),
    request.artifact.entryName,
  );
  const response = await sendAsync(
    fetcher,
    request,
    scriptPath(request, request.name),
    'PUT',
    form,
  );
  return response.ok ? { ok: true, value: null, diagnostics: [] } : response;
}
