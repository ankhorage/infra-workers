import type {
  InfraExecutionContext,
  InfraResourceStatus,
  InfraResult,
} from '@ankhorage/contracts/infra';

import { type Desired, identity, type Ports, requestAsync, scriptName } from './support.js';

/** Report the Worker, cron and domain presence without mutating state. */
export async function statusAsync(
  ports: Ports,
  context: InfraExecutionContext,
  desired: Desired,
): Promise<InfraResult<readonly InfraResourceStatus[]>> {
  const request = await requestAsync(context, desired);
  if (!request.ok) return request;
  const name = scriptName(context, desired);
  const script = await ports.controlPlane.scriptExistsAsync({ ...request.value, name });
  if (!script.ok) return script;
  const statuses: InfraResourceStatus[] = [
    { owner: identity(context, 'script'), state: script.value ? 'ready' : 'absent' },
  ];
  const wantedCrons = desired.selection.crons;
  if (wantedCrons !== undefined) {
    const present = script.value
      ? await ports.controlPlane.listCronsAsync({ ...request.value, name })
      : { ok: true as const, value: [] as readonly string[], diagnostics: [] };
    if (!present.ok) return present;
    statuses.push({
      owner: identity(context, 'cron'),
      state: wantedCrons.every((cron) => present.value.includes(cron)) ? 'ready' : 'degraded',
    });
  }
  const hostname = desired.selection.domain;
  if (hostname !== undefined) {
    const attached = script.value
      ? await ports.controlPlane.domainAttachedAsync({ ...request.value, name, hostname })
      : { ok: true as const, value: false, diagnostics: [] };
    if (!attached.ok) return attached;
    statuses.push({
      owner: identity(context, 'domain'),
      state: attached.value ? 'ready' : 'absent',
    });
  }
  return { ok: true, value: statuses, diagnostics: [] };
}
