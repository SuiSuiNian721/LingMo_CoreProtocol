import { z } from 'zod';

const viewSchema = z.object({
  id: z.string().min(1).max(40),
  type: z.enum(['array-bars', 'array-cells', 'variables', 'call-stack']),
  source: z.string().min(1).max(80),
  title: z.string().max(60)
}).strict();

export const sceneSpecSchema = z.object({
  version: z.literal(1),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  views: z.array(viewSchema).min(1).max(4)
}).strict();

export type SceneSpec = z.infer<typeof sceneSpecSchema>;

export function parseSceneSpec(value: unknown): SceneSpec {
  return sceneSpecSchema.parse(value);
}

export function fallbackScene(source = 'items'): SceneSpec {
  return {
    version: 1,
    accent: '#8b5cf6',
    views: [{ id: 'primary', type: 'array-bars', source, title: '算法状态' }]
  };
}
