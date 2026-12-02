import type {
  InfraDestroyRequest,
  InfraExecutionContext,
  InfraReconcileResult,
  InfraResult,
} from '@ankhorage/contracts/infra';

import {
  type Desired,
  failure,
  type Ports,
  requestAsync,
  scriptName,
  wasOwned,
} from './support.js';

/** Delete only the confirmed, ledger-owned Worker; suspension is unsupported and never destroys. */
export async function destroyAsync(
  ports: Ports,
  context: InfraExecutionContext,
  desired: Desired,
  request: InfraDestroyRequest,
): Promise<InfraResult<InfraReconcileResult>> {
  if (
    request.projectId !== context.projectId ||
    request.environment !== context.environment ||
    request.confirmation.projectId !== context.projectId ||
    request.confirmation.environment !== context.environment ||
    request.persistence.policy !== 'delete' ||
    !request.persistence.confirmedResources.some(
      (resource) => resource.resourceId === 'script' && resource.adapter === 'workers',
    )
  )
    return failure(
      'workers-destroy-unconfirmed',
      'Worker deletion requires exact confirmation and explicit deletion authorization; suspension is unsupported.',
    );
  if (!wasOwned(context, 'script'))
    return { ok: true, value: { resources: [], outputs: [] }, diagnostics: [] };
  const resolved = await requestAsync(context, desired);
  if (!resolved.ok) return resolved;
  const name = scriptName(context, desired);
  const hostname = desired.selection.domain;
  if (hostname !== undefined && wasOwned(context, 'domain')) {
    const detached = await ports.controlPlane.detachDomainAsync({
      ...resolved.value,
      name,
      hostname,
    });
    if (!detached.ok) return detached;
  }
  const deleted = await ports.controlPlane.deleteScriptAsync({ ...resolved.value, name });
  return deleted.ok
    ? { ok: true, value: { resources: [], outputs: [] }, diagnostics: [] }
    : deleted;
}
