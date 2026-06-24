import { describe, expect, it } from 'vitest';
import workerSource from './python.worker.ts?raw';

describe('Pyodide module Worker bootstrap', () => {
  it('uses the ESM loader instead of importScripts', () => {
    expect(workerSource).not.toContain('importScripts(');
    expect(workerSource).toContain('pyodide.mjs');
    expect(workerSource).not.toContain('.ffi.create_proxy');
  });

  it('maps supported imports to fixed Pyodide package names', () => {
    expect(workerSource).toContain("numpy: 'numpy'");
    expect(workerSource).toContain("scipy: 'scipy'");
    expect(workerSource).toContain("cvxpy: 'cvxpy-base'");
    expect(workerSource).not.toMatch(/loadPackage\(\s*source/);
  });
});
