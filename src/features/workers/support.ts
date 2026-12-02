import type {
  InfraExecutionContext,
  InfraResourceIdentity,
  InfraResult,
  InfraServerlessDesiredState,
} from '@ankhorage/contracts/infra';

import type {
  WorkersAdapterOptions,
  WorkersControlPlane,
  WorkersControlPlaneRequest,
} from '../../types/workers.js';

export type Desired = InfraServerlessDesiredState;
export type ResourceId = 'script' | 'cron' | 'domain';
export interface Ports {
  readonly controlPlane: WorkersControlPlane;
  readonly artifactSource: NonNullable<WorkersAdapterOptions['artifactSource']>;
}

/** Resolve the account scope and API token only at the execution boundary. */
export async function requestAsync(
  context: InfraExecutionContext,
  desired: Desired,
): Promise<InfraResult<WorkersControlPlaneRequest>> {
  const resolved = await context.credentials.resolveAsync(desired.selection.credentials);
  const token = resolved.ok ? resolved.value.CLOUDFLARE_API_TOKEN : undefined;
  const accountId =
    desired.selection.accountId ?? (resolved.ok ? resolved.value.CLOUDFLARE_ACCOUNT_ID : undefined);
  return typeof token === 'string' &&
    token.length > 0 &&
    typeof accountId === 'string' &&
    accountId.length > 0
    ? {
        ok: true,
        value: {
          token,
          accountId,
          ...(context.signal === undefined ? {} : { signal: context.signal }),
        },
        diagnostics: [],
      }
    : failure(
        'workers-credentials-unavailable',
        'Cloudflare control-plane credentials are unavailable.',
      );
}

/** Desired logical resources in dependency order. */
export function resourceIds(desired: Desired): readonly ResourceId[] {
  return [
    'script',
    ...(desired.selection.crons === undefined ? [] : (['cron'] as const)),
    ...(desired.selection.domain === undefined ? [] : (['domain'] as const)),
  ];
}

/** Worker script name: declared name or the project and environment identity. */
export function scriptName(context: InfraExecutionContext, desired: Desired): string {
  return (
    desired.selection.name ??
    `${context.projectId}-${context.environment}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-')
  );
}

/** Build one stable resource identity. */
export function identity(
  context: InfraExecutionContext,
  resourceId: ResourceId,
): InfraResourceIdentity {
  return {
    projectId: context.projectId,
    environment: context.environment,
    adapter: 'workers',
    resourceId,
  };
}

/** Check ledger ownership before treating a plan action as an update. */
export function wasOwned(context: InfraExecutionContext, resourceId: ResourceId): boolean {
  return (
    context.previous?.resources.some(
      (resource) =>
        resource.identity.projectId === context.projectId &&
        resource.identity.environment === context.environment &&
        resource.identity.adapter === 'workers' &&
        resource.identity.resourceId === resourceId,
    ) === true
  );
}

/** Construct a sanitized failed Infra result. */
export function failure(code: string, message: string): InfraResult<never> {
  return { ok: false, diagnostics: [{ severity: 'error', code, message }] };
}
