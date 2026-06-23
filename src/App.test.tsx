import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders the B1 workspace', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Python 动画实验室' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '运行代码' })).toBeInTheDocument();
  });
});
