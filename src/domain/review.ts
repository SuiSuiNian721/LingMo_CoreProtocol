import { z } from 'zod';

const reviewIssueSchema = z.object({
  code: z.string().min(1).max(40),
  message: z.string().min(1).max(240),
  line: z.number().int().positive().nullable()
}).strict();

const codeReviewSchema = z.object({
  decision: z.enum(['allow', 'warn', 'reject']),
  summary: z.string().min(1).max(300),
  issues: z.array(reviewIssueSchema).max(12)
}).strict();

export type CodeReview = z.infer<typeof codeReviewSchema>;
export function parseCodeReview(value: unknown): CodeReview {
  return codeReviewSchema.parse(value);
}
