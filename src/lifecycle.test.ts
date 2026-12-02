import { describe, expect, it } from 'bun:test';

import { createInfraAdapter } from './index.js';
import {
  artifactSource,
  bytes,
  context,
  desired,
  fakeControlPlane,
  ledger,
  ok,
} from './testing/fixtures.js';

describe('Workers adapter validate, plan and status', () => {
  it('plans updates only for owned resources', async () => {
    const fake = fakeControlPlane({ exists: false, domain: false });
    const adapter = createInfraAdapter({ controlPlane: fake.controlPlane, artifactSource });
    const plan = await adapter.planAsync(context(ledger('script')), desired);
    expect(plan.ok && plan.value.map((action) => action.operation)).toEqual([
      'update',
      'create',
      'create',
    ]);
  });

  it('rejects assets without an SPA entry document', async () => {
    const fake = fakeControlPlane({ exists: false, domain: false });
    const adapter = createInfraAdapter({
      controlPlane: fake.controlPlane,
      artifactSource: {
        readAsync: () => ok({ entryName: 'index.js', entry: bytes(''), assets: [] }),
      },
    });
    expect((await adapter.validateAsync(context(), desired)).ok).toBe(false);
  });

  it('rejects unresolved secret bindings', async () => {
    const fake = fakeControlPlane({ exists: false, domain: false });
    const adapter = createInfraAdapter({ controlPlane: fake.controlPlane, artifactSource });
    const base = context();
    const result = await adapter.validateAsync(
      {
        ...base,
        credentials: {
          ...base.credentials,
          resolveAsync: () => ok({ CLOUDFLARE_API_TOKEN: 't', CLOUDFLARE_ACCOUNT_ID: 'a' }),
        },
      },
      desired,
    );
    expect(result.ok).toBe(false);
  });

  it('reports status per resource', async () => {
    const fake = fakeControlPlane({ exists: true, domain: true });
    const adapter = createInfraAdapter({ controlPlane: fake.controlPlane, artifactSource });
    const status = await adapter.statusAsync(context(ledger('script')), desired);
    expect(status.ok && status.value.map((item) => item.state)).toEqual([
      'ready',
      'ready',
      'ready',
    ]);
  });
});
