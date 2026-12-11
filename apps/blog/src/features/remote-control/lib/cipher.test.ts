import { describe, expect, it } from 'vitest';
import { importKey, newKey, seal, unseal } from './cipher';

describe('remote cipher', () => {
  it('opens what the other side sealed', async () => {
    const key = await importKey(newKey());
    const sealed = await seal(key, 'remote', '{"type":"step","delta":1}');
    expect(sealed).not.toContain('step');
    await expect(unseal(key, 'remote', sealed)).resolves.toBe('{"type":"step","delta":1}');
  });

  it('refuses a frame reflected back to its sender', async () => {
    const key = await importKey(newKey());
    const sealed = await seal(key, 'host', 'hello');
    await expect(unseal(key, 'remote', sealed)).rejects.toThrow();
  });

  it('refuses a frame sealed with another key', async () => {
    const sealed = await seal(await importKey(newKey()), 'host', 'hello');
    await expect(unseal(await importKey(newKey()), 'host', sealed)).rejects.toThrow();
  });

  it('refuses a key of the wrong length', async () => {
    await expect(importKey('AAAA')).rejects.toThrow(TypeError);
  });
});
