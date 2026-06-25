import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiSettings } from './ApiSettings';

describe('ApiSettings', () => {
  it('requires destination confirmation before saving in-memory credentials', () => {
    const onSave = vi.fn();
    const localSet = vi.spyOn(Storage.prototype, 'setItem');
    render(<ApiSettings configured={false} onSave={onSave} />);

    fireEvent.click(screen.getByRole('button', { name: 'AI 设置' }));
    fireEvent.change(screen.getByLabelText('接口地址'), { target: { value: 'https://api.example.com/v1/chat/completions' } });
    fireEvent.change(screen.getByLabelText('模型名称'), { target: { value: 'demo-model' } });
    fireEvent.change(screen.getByLabelText('API Key'), { target: { value: 'secret-key' } });
    fireEvent.click(screen.getByRole('button', { name: '准备保存' }));

    expect(screen.getByText('api.example.com')).toBeInTheDocument();
    expect(screen.getByText(/Python 源码或数学问题/)).toBeInTheDocument();
    expect(screen.getByText(/工具计划与动画场景生成/)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '确认发送并保存' }));
    expect(onSave).toHaveBeenCalledWith({
      endpoint: 'https://api.example.com/v1/chat/completions', model: 'demo-model', apiKey: 'secret-key'
    });
    expect(localSet).not.toHaveBeenCalled();
    localSet.mockRestore();
  });

  it('clears an unconfirmed key when settings close', () => {
    render(<ApiSettings configured={false} onSave={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'AI 设置' }));
    fireEvent.change(screen.getByLabelText('API Key'), { target: { value: 'temporary' } });
    fireEvent.click(screen.getByRole('button', { name: '关闭设置' }));
    fireEvent.click(screen.getByRole('button', { name: 'AI 设置' }));
    expect(screen.getByLabelText('API Key')).toHaveValue('');
  });

  it('keeps a confirmed in-memory key available without displaying it again', () => {
    const onSave = vi.fn();
    const configuration = {
      endpoint: 'https://api.deepseek.com',
      model: 'deepseek-v4-pro',
      apiKey: 'saved-secret'
    };
    render(<ApiSettings configured configuration={configuration} onSave={onSave} />);

    fireEvent.click(screen.getByRole('button', { name: 'AI 已配置' }));

    expect(screen.getByLabelText('接口地址')).toHaveValue(configuration.endpoint);
    expect(screen.getByLabelText('模型名称')).toHaveValue(configuration.model);
    expect(screen.getByLabelText('API Key')).toHaveValue('');
    expect(screen.getByLabelText('API Key')).toHaveAttribute('placeholder', '已保存；留空继续使用');
    expect(screen.getByRole('button', { name: '准备保存' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: '准备保存' }));
    fireEvent.click(screen.getByRole('button', { name: '确认发送并保存' }));
    expect(onSave).toHaveBeenCalledWith(configuration);
  });
});
