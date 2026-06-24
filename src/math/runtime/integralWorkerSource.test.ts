import { describe, expect, it } from 'vitest';
import workerSource from './integral.worker.ts?raw';

describe('integral Worker source', () => {
  it('loads only fixed numerical packages and the restricted runner', () => {
    expect(workerSource).toContain("loadPackage(['numpy', 'scipy'])");
    expect(workerSource).toContain("./integral_runner.py?raw");
    expect(workerSource).not.toContain('importScripts(');
    expect(workerSource).not.toMatch(/loadPackage\([^\)]*input/);
  });
});
