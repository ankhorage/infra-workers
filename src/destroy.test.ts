import { describe, expect, it } from 'bun:test';

import { createInfraAdapter } from './index.js';
import {
  artifactSource,
  context,
  desired,
  fakeControlPlane,
  ledger,
  owned,
} from './testing/fixtures.js';

const base = {
  projectId: 'zefix',
  environment: 'production' as const,
  confirmation: { projectId: 'zefix', environment: 'production' as const },
};

describe('Workers adapter destroy and generate', () => {
  it('refuses to destroy when deletion is not explicitly authorized', async () => {
    const fake = fakeControlPlane({ exists: true, domain: true });
    const adapter = createInfraAdapter({ controlPlane: fake.controlPlane, artifactSource });
    const result = await adapter.destroyAsync(context(ledger('script')), desired, {
      ...base,
      persistence: { policy: 'retain' },
    });
    expect(result.ok).toBe(false);
    expect(fake.calls).toEqual([]);
  });

  it('deletes the owned domain and Worker with exact confirmation', async () => {
    const fake = fakeControlPlane({ exists: true, domain: true });
    const adapter = createInfraAdapter({ controlPlane: fake.controlPlane, artifactSource });
    const result = await adapter.destroyAsync(context(ledger('script', 'domain')), desired, {
      ...base,
      persistence: { policy: 'delete', confirmedResources: [owned('script').identity] },
    });
    expect(result.ok).toBe(true);
    expect(fake.calls).toEqual(['detach', 'delete']);
  });

  it('generates local Worker configuration without secret values', async () => {
    const adapter = createInfraAdapter({ artifactSource });
    const generated = await adapter.generateAsync?.(context(), desired);
    const content = generated?.ok === true ? (generated.value[0]?.content ?? '') : '';
    expect(content).toContain('"run_worker_first"');
    expect(content).toContain('PUBLIC_MODE');
    expect(content).not.toContain('DATABASE_URL');
  });
});
