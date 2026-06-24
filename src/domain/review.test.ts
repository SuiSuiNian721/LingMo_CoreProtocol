import { describe, expect, it } from 'vitest';
import { parseCodeReview } from './review';

describe('parseCodeReview', () => {
  it('accepts a bounded warning with structured issues', () => {
    expect(parseCodeReview({
      decision: 'warn',
      summary: '可能越界',
      issues: [{ code: 'index', message: '索引可能越界', line: 4 }]
    })).toMatchObject({ decision: 'warn' });
  });

  it('rejects decisions outside the protocol', () => {
    expect(() => parseCodeReview({ decision: 'execute', summary: 'ok', issues: [] })).toThrow();
  });
});
