import { describe, expect, it } from 'vitest';
import workerSource from './python.worker.ts?raw';

describe('Pyodide module Worker bootstrap', () => {
  it('uses the ESM loader instead of importScripts', () => {
    expect(workerSource).not.toContain('importScripts(');
    expect(workerSource).toContain('pyodide.mjs');
    expect(workerSource).not.toContain('.ffi.create_proxy');
  });
});
