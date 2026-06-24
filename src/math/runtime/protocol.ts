import type { IntegralInput, IntegralTrace } from '../domain/integral';
import type { IntegralToolPlan } from '../domain/toolPlan';

export type IntegralPhase = 'loading-packages' | 'executing-tools';
export type IntegralWorkerRequest = {
  type: 'run';
  runId: string;
  input: IntegralInput;
  plan: IntegralToolPlan;
};
export type IntegralWorkerResponse =
  | { type: 'ready' }
  | { type: 'phase'; runId: string; phase: IntegralPhase }
  | { type: 'result'; runId: string; trace: IntegralTrace }
  | { type: 'failure'; runId: string; code: 'policy' | 'quota' | 'runtime' | 'package-load' | 'worker'; message: string };

export function isIntegralWorkerResponse(value: unknown): value is IntegralWorkerResponse {
  if (!value || typeof value !== 'object' || !('type' in value)) return false;
  return ['ready', 'phase', 'result', 'failure'].includes(String((value as { type?: unknown }).type));
}
