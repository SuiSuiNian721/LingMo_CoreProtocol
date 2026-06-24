import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ModuleTabs } from './ModuleTabs';

it('exposes accessible algorithm and integral tabs', () => {
  const onChange = vi.fn();
  render(<ModuleTabs value="algorithm" onChange={onChange} />);
  expect(screen.getByRole('tab', { name: '算法代码' })).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(screen.getByRole('tab', { name: '数学积分' }));
  expect(onChange).toHaveBeenCalledWith('integral');
});
