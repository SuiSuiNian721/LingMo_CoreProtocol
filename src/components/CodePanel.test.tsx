import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { examples } from '../domain/examples';
import { CodePanel } from './CodePanel';

describe('CodePanel', () => {
  it('does not render Python module line zero as visible text', () => {
    render(
      <CodePanel
        source="items = [1]"
        activeLine={0}
        examples={examples}
        selectedId="bubble"
        running={false}
        onSourceChange={vi.fn()}
        onExampleChange={vi.fn()}
        onRun={vi.fn()}
      />
    );

    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
});
