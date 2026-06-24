import { z } from 'zod';

const stepSchema = z.discriminatedUnion('tool', [
  z.object({ tool: z.literal('validate_integral') }).strict(),
  z.object({
    tool: z.literal('adaptive_integral'),
    tolerance: z.number().finite().min(1e-8).max(1e-3)
  }).strict(),
  z.object({
    tool: z.literal('riemann_animation'),
    grids: z.array(z.number().int().min(2).max(32)).min(1).max(4),
    sample: z.literal('midpoint')
  }).strict(),
  z.object({
    tool: z.literal('iterated_slices'),
    outerAxis: z.enum(['x', 'y']),
    sliceCount: z.number().int().min(4).max(24)
  }).strict(),
  z.object({
    tool: z.literal('compose_scene'),
    primary: z.literal('riemann'),
    secondary: z.literal('slices')
  }).strict()
]);

const expectedOrder = [
  'validate_integral',
  'adaptive_integral',
  'riemann_animation',
  'iterated_slices',
  'compose_scene'
] as const;

export const integralToolPlanSchema = z.object({
  version: z.literal(1),
  steps: z.array(stepSchema).length(5)
}).strict().superRefine((plan, context) => {
  if (plan.steps.some((step, index) => step.tool !== expectedOrder[index])) {
    context.addIssue({ code: 'custom', path: ['steps'], message: '工具顺序不符合积分协议' });
    return;
  }
  const riemann = plan.steps[2];
  if (riemann.tool === 'riemann_animation'
      && riemann.grids.some((grid, index) => index > 0 && grid <= riemann.grids[index - 1])) {
    context.addIssue({ code: 'custom', path: ['steps', 2, 'grids'], message: '网格层级必须严格递增' });
  }
});

export type IntegralToolPlan = z.infer<typeof integralToolPlanSchema>;

export function parseIntegralToolPlan(value: unknown): IntegralToolPlan {
  return integralToolPlanSchema.parse(value);
}
