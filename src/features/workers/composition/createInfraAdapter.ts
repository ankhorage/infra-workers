import type {
  InfraExecutionContext,
  InfraPlanAction,
  InfraResult,
  InfraServerlessAdapter,
} from '@ankhorage/contracts/infra';

import { infraAdapterDescriptor } from '../../../constants/infra.js';
import type { WorkersAdapterOptions } from '../../../types/workers.js';
import { createFetchWorkersControlPlane } from '../adapters/outbound/createFetchWorkersControlPlane.js';
import { createFileArtifactSource } from '../adapters/outbound/createFileArtifactSource.js';
import { secretBindingsAsync } from '../bindings.js';
import { destroyAsync } from '../destroy.js';
import { ensureAsync } from '../ensure.js';
import { generate } from '../generate.js';
import { statusAsync } from '../status.js';
import {
  type Desired,
  failure,
  identity,
  type Ports,
  requestAsync,
  resourceIds,
  wasOwned,
} from '../support.js';

/** Create the canonical Workers serverless adapter using the published Infra lifecycle boundary. */
export function createInfraAdapter(options: WorkersAdapterOptions = {}): InfraServerlessAdapter {
  const ports: Ports = {
    controlPlane: options.controlPlane ?? createFetchWorkersControlPlane(),
    artifactSource: options.artifactSource ?? createFileArtifactSource(options.projectRoot ?? '.'),
  };
  return {
    descriptor: infraAdapterDescriptor,
    validateAsync: (context, desired) => validateAsync(ports, context, desired),
    planAsync: (context, desired) => Promise.resolve(plan(context, desired)),
    ensureAsync: (context, desired) => ensureAsync(ports, context, desired),
    statusAsync: (context, desired) => statusAsync(ports, context, desired),
    destroyAsync: (context, desired, request) => destroyAsync(ports, context, desired, request),
    generateAsync: (context, desired) => Promise.resolve(generate(context, desired)),
  };
}

/** Validate credentials, the built artifact and the SPA entry document without mutating anything. */
async function validateAsync(
  ports: Ports,
  context: InfraExecutionContext,
  desired: Desired,
): Promise<InfraResult<null>> {
  const request = await requestAsync(context, desired);
  if (!request.ok) return request;
  const artifact = await ports.artifactSource.readAsync(desired.artifact);
  if (!artifact.ok) return artifact;
  if (!artifact.value.assets.some((asset) => asset.path === '/index.html'))
    return failure(
      'workers-assets-index-missing',
      'The static assets directory has no index.html for SPA navigation.',
    );
  const secrets = await secretBindingsAsync(context, desired);
  return secrets.ok ? { ok: true, value: null, diagnostics: [] } : secrets;
}

/** Plan from ledger ownership without provider mutation. */
function plan(
  context: InfraExecutionContext,
  desired: Desired,
): InfraResult<readonly InfraPlanAction[]> {
  return {
    ok: true,
    value: resourceIds(desired).map((resourceId) => {
      const owned = wasOwned(context, resourceId);
      return {
        owner: identity(context, resourceId),
        operation: owned ? 'update' : 'create',
        impact: 'none',
        detail: `Workers ${resourceId}: ${owned ? 'update' : 'create'}.`,
        dependsOn: resourceId === 'script' ? [] : [identity(context, 'script')],
      } satisfies InfraPlanAction;
    }),
    diagnostics: [],
  };
}
