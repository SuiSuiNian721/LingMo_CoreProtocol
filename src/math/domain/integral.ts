import { z } from 'zod';

const boundedNumber = z.number().finite().min(-1_000_000).max(1_000_000);

export const integralInputSchema = z.object({
  expression: z.string().trim().min(1).max(500),
  xMin: boundedNumber,
  xMax: boundedNumber,
  yMin: boundedNumber,
  yMax: boundedNumber,
  intent: z.string().trim().max(500)
}).strict().superRefine((value, context) => {
  if (value.xMin >= value.xMax) {
    context.addIssue({ code: 'custom', path: ['xMax'], message: 'x 上界必须大于下界' });
  }
  if (value.yMin >= value.yMax) {
    context.addIssue({ code: 'custom', path: ['yMax'], message: 'y 上界必须大于下界' });
  }
});

export type IntegralInput = z.infer<typeof integralInputSchema>;

export type IntegralCell = {
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
  contribution: number;
};

export type IntegralSlice = {
  axis: 'x' | 'y';
  position: number;
  points: Array<{ u: number; value: number }>;
  area: number;
};

export type IntegralFrame = {
  step: number;
  kind: 'riemann' | 'slice' | 'summary';
  label: string;
  approximation: number;
  positive: number;
  negative: number;
  error: number;
  gridSize?: number;
  cells?: IntegralCell[];
  slice?: IntegralSlice;
};

export type IntegralTrace = {
  version: 1;
  input: IntegralInput;
  referenceValue: number;
  estimatedError: number;
  frames: IntegralFrame[];
};

export function parseIntegralInput(value: unknown): IntegralInput {
  return integralInputSchema.parse(value);
}
