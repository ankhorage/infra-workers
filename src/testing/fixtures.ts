import type {
  InfraExecutionContext,
  InfraLedger,
  InfraServerlessDesiredState,
} from '@ankhorage/contracts/infra';

import type {
  WorkersArtifactSource,
  WorkersControlPlane,
  WorkersDeployRequest,
} from '../types/workers.js';

export const ok = <T>(value: T) => Promise.resolve({ ok: true as const, value, diagnostics: [] });
export const bytes = (text: string) => new TextEncoder().encode(text);

export const desired: InfraServerlessDesiredState = {
  selection: {
    provider: 'workers',
    credentials: { source: 'control-plane', name: 'cloudflare' },
    compatibilityDate: '2026-11-01',
    assets: { directory: 'dist/web' },
    apiRoutes: ['/api/*'],
    vars: { PUBLIC_MODE: 'production' },
    secrets: { DATABASE_URL: { source: 'control-plane', name: 'DATABASE_URL' } },
    domain: 'app.example.com',
    crons: ['0 * * * *'],
  },
  artifact: { entry: 'dist/worker/index.js', assetsDirectory: 'dist/web' },
  availableOutputs: [],
};

export const owned = (resourceId: string) => ({
  identity: {
    projectId: 'zefix',
    environment: 'production' as const,
    adapter: 'workers' as const,
    resourceId,
  },
  persistent: false,
  retention: 'delete-on-destroy' as const,
  dependsOn: [],
});

export const ledger = (...ids: string[]): InfraLedger => ({
  schemaVersion: 1,
  projectId: 'zefix',
  environment: 'production',
  targets: [],
  resources: ids.map(owned),
  outputs: [],
  artifacts: [],
});

export const context = (previous?: InfraLedger): InfraExecutionContext => ({
  projectId: 'zefix',
  environment: 'production',
  desired: { deployment: { runtime: desired.selection } },
  ...(previous === undefined ? {} : { previous }),
  credentials: {
    findAsync: () => ok(null),
    resolveAsync: (reference) =>
      ok(
        reference.name === 'cloudflare'
          ? { CLOUDFLARE_API_TOKEN: 'cf-token', CLOUDFLARE_ACCOUNT_ID: 'acct' }
          : { [reference.name]: 'postgres://private' },
      ),
    persistAsync: () => ok(null),
  },
  secrets: { resolveAsync: () => ok('unused') },
});

export const artifactSource: WorkersArtifactSource = {
  readAsync: () =>
    ok({
      entryName: 'index.js',
      entry: bytes('export default {}'),
      assets: [{ path: '/index.html', content: bytes('<html></html>') }],
    }),
};

export function fakeControlPlane(state: { exists: boolean; domain: boolean }) {
  const calls: string[] = [];
  const deploys: WorkersDeployRequest[] = [];
  const step = (name: string) => () => {
    calls.push(name);
    return ok(null);
  };
  const controlPlane: WorkersControlPlane = {
    scriptExistsAsync: () => ok(state.exists),
    deployAsync: (request) => {
      deploys.push(request);
      return step('deploy')();
    },
    deleteScriptAsync: step('delete'),
    listCronsAsync: () => ok(['0 * * * *']),
    setCronsAsync: step('crons'),
    domainAttachedAsync: () => ok(state.domain),
    attachDomainAsync: step('attach'),
    detachDomainAsync: step('detach'),
  };
  return { controlPlane, calls, deploys };
}
