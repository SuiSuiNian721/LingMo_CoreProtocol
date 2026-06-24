import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestIntegralPlan } from './integralPlanClient';

const input = { expression: 'x + y', xMin: 0, xMax: 1, yMin: 0, yMax: 1, intent: '' };
const plan = {
  version: 1,
  steps: [
    { tool: 'validate_integral' },
    { tool: 'adaptive_integral', tolerance: 1e-6 },
    { tool: 'riemann_animation', grids: [4, 8, 16], sample: 'midpoint' },
    { tool: 'iterated_slices', outerAxis: 'y', sliceCount: 12 },
    { tool: 'compose_scene', primary: 'riemann', secondary: 'slices' }
  ]
};

afterEach(() => vi.unstubAllGlobals());

describe('requestIntegralPlan', () => {
  it('parses a strict ToolPlan response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify(plan) } }] })
    }));

    await expect(requestIntegralPlan({
      endpoint: 'https://api.example.com/chat',
      model: 'demo',
      apiKey: 'key',
      input,
      signal: new AbortController().signal
    })).resolves.toEqual(plan);
  });

  it('rejects unknown tools from AI', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"tool":"exec"}' } }] })
    }));

    await expect(requestIntegralPlan({
      endpoint: 'https://api.example.com/chat',
      model: 'demo',
      apiKey: 'key',
      input,
      signal: new AbortController().signal
    })).rejects.toMatchObject({ code: 'schema' });
  });

  it('sends the integral as untrusted structured data', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify(plan) } }] })
    });
    vi.stubGlobal('fetch', fetchMock);

    await requestIntegralPlan({ endpoint: 'https://api.example.com/chat', model: 'demo', apiKey: 'key', input, signal: new AbortController().signal });
    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(JSON.parse(requestBody.messages[1].content)).toEqual({ integral: input });
  });
});
