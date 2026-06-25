import { afterEach, describe, expect, it, vi } from 'vitest';
import { INTEGRAL_PLAN_PROMPT, requestIntegralPlan } from './integralPlanClient';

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
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(plan) } }]
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })));

    await expect(requestIntegralPlan({
      endpoint: 'https://api.example.com/chat',
      model: 'demo',
      apiKey: 'key',
      input,
      signal: new AbortController().signal
    })).resolves.toEqual(plan);
  });

  it('parses a ToolPlan wrapped in a markdown JSON fence', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: `\`\`\`json\n${JSON.stringify(plan)}\n\`\`\`` } }]
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })));

    await expect(requestIntegralPlan({
      endpoint: 'https://api.example.com/chat',
      model: 'demo',
      apiKey: 'key',
      input,
      signal: new AbortController().signal
    })).resolves.toEqual(plan);
  });

  it('keeps the planner prompt as a strict machine-readable contract', () => {
    expect(INTEGRAL_PLAN_PROMPT).toContain('Return exactly one JSON object');
    expect(INTEGRAL_PLAN_PROMPT).toContain('Do not wrap the JSON in markdown fences');
    expect(INTEGRAL_PLAN_PROMPT).toContain('"version": 1');
    expect(INTEGRAL_PLAN_PROMPT).toContain('"steps"');
  });

  it('rejects unknown tools from AI', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: '{"tool":"exec"}' } }]
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })));

    await expect(requestIntegralPlan({
      endpoint: 'https://api.example.com/chat',
      model: 'demo',
      apiKey: 'key',
      input,
      signal: new AbortController().signal
    })).rejects.toMatchObject({ code: 'schema' });
  });

  it('sends the integral as untrusted structured data', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(plan) } }]
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);

    await requestIntegralPlan({ endpoint: 'https://api.example.com/chat', model: 'demo', apiKey: 'key', input, signal: new AbortController().signal });
    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(JSON.parse(requestBody.messages[1].content)).toEqual({ integral: input });
  });
});
