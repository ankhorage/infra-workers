import type { InfraExecutionContext, InfraResult } from '@ankhorage/contracts/infra';

import type { WorkersBinding } from '../../types/workers.js';
import { type Desired, failure } from './support.js';

/** Plain-text and resolved secret bindings for one deployment. */
export async function bindingsAsync(
  context: InfraExecutionContext,
  desired: Desired,
): Promise<InfraResult<readonly WorkersBinding[]>> {
  const secrets = await secretBindingsAsync(context, desired);
  if (!secrets.ok) return secrets;
  const plain = Object.entries(desired.selection.vars ?? {}).map(([name, text]) => ({
    type: 'plain_text' as const,
    name,
    text,
  }));
  return { ok: true, value: [...plain, ...secrets.value], diagnostics: [] };
}

/** Resolve each declared secret binding from its control-plane credential bundle. */
export async function secretBindingsAsync(
  context: InfraExecutionContext,
  desired: Desired,
): Promise<InfraResult<readonly WorkersBinding[]>> {
  const resolved = await Promise.all(
    Object.entries(desired.selection.secrets ?? {}).map(async ([name, reference]) => {
      const bundle = await context.credentials.resolveAsync(reference);
      const text = bundle.ok ? bundle.value[reference.name] : undefined;
      return typeof text === 'string' && text.length > 0
        ? { type: 'secret_text' as const, name, text }
        : undefined;
    }),
  );
  return resolved.every((binding) => binding !== undefined)
    ? { ok: true, value: resolved, diagnostics: [] }
    : failure(
        'workers-secret-unavailable',
        'A declared Worker secret binding could not be resolved.',
      );
}
