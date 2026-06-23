import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiSettings } from './ApiSettings';

describe('ApiSettings', () => {
  it('requires explicit destination confirmation before exposing credentials to the request callback', () => {
    const onGenerate = vi.fn();
    const localSet = vi.spyOn(Storage.prototype, 'setItem');
    render(<ApiSettings disabled={false} onGenerate={onGenerate} />);

    fireEvent.click(screen.getByRole('button', { name: 'AI 布局设置' }));
    fireEvent.change(screen.getByLabelText('接口地址'), { target: { value: 'https://api.example.com/v1/chat/completions' } });
    fireEvent.change(screen.getByLabelText('模型名称'), { target: { value: 'demo-model' } });
    fireEvent.change(screen.getByLabelText('API Key'), { target: { value: 'secret-key' } });
    fireEvent.click(screen.getByRole('button', { name: '准备生成布局' }));

    expect(screen.getByText('api.example.com')).toBeInTheDocument();
    expect(screen.getByText(/Python 源码与压缩 Trace/)).toBeInTheDocument();
    expect(onGenerate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '确认发送并生成' }));
    expect(onGenerate).toHaveBeenCalledWith({
      endpoint: 'https://api.example.com/v1/chat/completions',
      model: 'demo-model',
      apiKey: 'secret-key'
    });
    expect(localSet).not.toHaveBeenCalled();
    localSet.mockRestore();
  });

  it('clears the key when settings close', () => {
    render(<ApiSettings disabled={false} onGenerate={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'AI 布局设置' }));
    fireEvent.change(screen.getByLabelText('API Key'), { target: { value: 'temporary' } });
    fireEvent.click(screen.getByRole('button', { name: '关闭设置' }));
    fireEvent.click(screen.getByRole('button', { name: 'AI 布局设置' }));
    expect(screen.getByLabelText('API Key')).toHaveValue('');
  });
});
