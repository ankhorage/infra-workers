import { INFRA_ADAPTER_CATALOG } from '@ankhorage/contracts/infra';
import { describe, expect, it } from 'bun:test';

import { createInfraAdapter, infraAdapterDescriptor } from './index.js';
import { artifactSource, context, desired, fakeControlPlane, ledger } from './testing/fixtures.js';

describe('Workers adapter ensure', () => {
  it('exports the exact published Contracts descriptor', () => {
    expect(infraAdapterDescriptor).toEqual(INFRA_ADAPTER_CATALOG.workers);
    expect(createInfraAdapter().descriptor).toBe(infraAdapterDescriptor);
  });

  it('deploys bindings, crons and domain and keeps secrets out of results', async () => {
    const fake = fakeControlPlane({ exists: false, domain: false });
    const adapter = createInfraAdapter({ controlPlane: fake.controlPlane, artifactSource });
    const result = await adapter.ensureAsync(context(), desired);
    expect(result.ok).toBe(true);
    expect(fake.calls).toEqual(['deploy', 'crons', 'attach']);
    expect(fake.deploys[0]?.apiRoutes).toEqual(['/api/*']);
    expect(fake.deploys[0]?.bindings).toEqual([
      { type: 'plain_text', name: 'PUBLIC_MODE', text: 'production' },
      { type: 'secret_text', name: 'DATABASE_URL', text: 'postgres://private' },
    ]);
    expect(JSON.stringify(result)).not.toContain('postgres://private');
    expect(JSON.stringify(result)).not.toContain('cf-token');
  });

  it('never overwrites a Worker this ledger does not own', async () => {
    const fake = fakeControlPlane({ exists: true, domain: false });
    const adapter = createInfraAdapter({ controlPlane: fake.controlPlane, artifactSource });
    expect((await adapter.ensureAsync(context(), desired)).ok).toBe(false);
    expect(fake.calls).toEqual([]);
  });

  it('never takes over a domain this ledger does not own', async () => {
    const fake = fakeControlPlane({ exists: true, domain: true });
    const adapter = createInfraAdapter({ controlPlane: fake.controlPlane, artifactSource });
    expect((await adapter.ensureAsync(context(ledger('script')), desired)).ok).toBe(false);
    expect(fake.calls).not.toContain('attach');
  });
});
