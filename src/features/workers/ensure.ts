import type {
  InfraExecutionContext,
  InfraOutput,
  InfraOwnedResource,
  InfraReconcileResult,
  InfraResult,
} from '@ankhorage/contracts/infra';

import type { WorkersControlPlane, WorkersControlPlaneRequest } from '../../types/workers.js';
import { bindingsAsync } from './bindings.js';
import {
  type Desired,
  failure,
  identity,
  type Ports,
  requestAsync,
  resourceIds,
  scriptName,
  wasOwned,
} from './support.js';

/** Deploy the Worker with its assets, then converge crons and the custom domain. */
export async function ensureAsync(
  ports: Ports,
  context: InfraExecutionContext,
  desired: Desired,
): Promise<InfraResult<InfraReconcileResult>> {
  const request = await requestAsync(context, desired);
  if (!request.ok) return request;
  const name = scriptName(context, desired);
  const exists = await ports.controlPlane.scriptExistsAsync({ ...request.value, name });
  if (!exists.ok) return exists;
  // A script this ledger never created is never overwritten.
  if (exists.value && !wasOwned(context, 'script'))
    return failure(
      'workers-script-unowned',
      'A Worker with this name exists and is not owned by this project environment.',
    );
  const artifact = await ports.artifactSource.readAsync(desired.artifact);
  if (!artifact.ok) return artifact;
  const bindings = await bindingsAsync(context, desired);
  if (!bindings.ok) return bindings;
  const deployed = await ports.controlPlane.deployAsync({
    ...request.value,
    name,
    compatibilityDate: desired.selection.compatibilityDate,
    apiRoutes: desired.selection.apiRoutes,
    bindings: bindings.value,
    artifact: artifact.value,
  });
  if (!deployed.ok) return deployed;
  const crons = await ports.controlPlane.setCronsAsync({
    ...request.value,
    name,
    crons: desired.selection.crons ?? [],
  });
  if (!crons.ok) return crons;
  const domain = await ensureDomainAsync(ports.controlPlane, request.value, name, desired, context);
  if (!domain.ok) return domain;
  return {
    ok: true,
    value: {
      resources: ownedResources(context, desired, name),
      outputs: outputs(context, desired),
    },
    diagnostics: [],
  };
}

/** Attach the declared domain, or detach a previously owned one that is no longer declared. */
async function ensureDomainAsync(
  controlPlane: WorkersControlPlane,
  request: WorkersControlPlaneRequest,
  name: string,
  desired: Desired,
  context: InfraExecutionContext,
): Promise<InfraResult<null>> {
  const hostname = desired.selection.domain;
  if (hostname === undefined) return { ok: true, value: null, diagnostics: [] };
  const attached = await controlPlane.domainAttachedAsync({ ...request, name, hostname });
  if (!attached.ok) return attached;
  if (attached.value && !wasOwned(context, 'domain'))
    return failure(
      'workers-domain-unowned',
      'The declared domain is already attached and not owned by this project environment.',
    );
  return attached.value
    ? { ok: true, value: null, diagnostics: [] }
    : controlPlane.attachDomainAsync({ ...request, name, hostname });
}

/** Describe the owned resources; the Worker is persistent code but safely recreatable. */
function ownedResources(
  context: InfraExecutionContext,
  desired: Desired,
  name: string,
): readonly InfraOwnedResource[] {
  return resourceIds(desired).map((resourceId) => ({
    identity: identity(context, resourceId),
    ...(resourceId === 'script' ? { externalId: name } : {}),
    persistent: false,
    retention: 'delete-on-destroy' as const,
    dependsOn: resourceId === 'script' ? [] : [identity(context, 'script')],
  }));
}

/** Publish only the non-secret public URL when a custom domain is declared. */
function outputs(context: InfraExecutionContext, desired: Desired): readonly InfraOutput[] {
  return desired.selection.domain === undefined
    ? []
    : [
        {
          owner: identity(context, 'domain'),
          name: 'url',
          visibility: 'public',
          value: `https://${desired.selection.domain}`,
        },
      ];
}
