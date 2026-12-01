import { describe, expect, it } from 'vitest';
import { z } from 'zod';

describe('Test harness smoke check', () => {
  it('runs Vitest with Zod and jsdom environment', () => {
    const schema = z.object({ ok: z.literal(true) });
    expect(schema.parse({ ok: true })).toEqual({ ok: true });
    expect(typeof document).toBe('object');
  });
});
