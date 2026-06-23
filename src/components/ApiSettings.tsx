import { useMemo, useState } from 'react';

export type ApiConfiguration = { endpoint: string; model: string; apiKey: string };
type Props = { disabled: boolean; onGenerate: (configuration: ApiConfiguration) => void | Promise<void> };

export function ApiSettings({ disabled, onGenerate }: Props) {
  const [open, setOpen] = useState(false);
  const [endpoint, setEndpoint] = useState('https://api.openai.com/v1/chat/completions');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [prepared, setPrepared] = useState(false);
  const [busy, setBusy] = useState(false);

  const host = useMemo(() => {
    try { return new URL(endpoint).host; } catch { return '无效地址'; }
  }, [endpoint]);

  function close() {
    setOpen(false);
    setPrepared(false);
    setApiKey('');
  }

  async function confirm() {
    setBusy(true);
    try {
      await onGenerate({ endpoint, model, apiKey });
      setPrepared(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="api-settings">
      <button className="ghost-button" type="button" disabled={disabled} onClick={() => setOpen(true)}>AI 布局设置</button>
      {open && (
        <div className="modal-backdrop" role="presentation">
          <section className="api-modal" role="dialog" aria-modal="true" aria-labelledby="api-title">
            <div className="panel-heading">
              <div><span className="panel-kicker">OPTIONAL / BYOK</span><h2 id="api-title">AI 布局设置</h2></div>
              <button className="icon-button" type="button" aria-label="关闭设置" onClick={close}>×</button>
            </div>
            <div className="api-form">
              <label>接口地址<input aria-label="接口地址" type="url" value={endpoint} onChange={(event) => { setEndpoint(event.target.value); setPrepared(false); }} /></label>
              <label>模型名称<input aria-label="模型名称" value={model} onChange={(event) => setModel(event.target.value)} placeholder="例如 gpt-4.1-mini" /></label>
              <label>API Key<input aria-label="API Key" type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" /></label>
              <p className="privacy-copy">Key 只保存在当前组件内存；关闭面板或刷新页面后清除，不写入浏览器存储。</p>
              {!prepared ? (
                <button className="run-button" type="button" disabled={!endpoint || !model || !apiKey} onClick={() => setPrepared(true)}>准备生成布局</button>
              ) : (
                <div className="consent-box">
                  <strong>发送前确认</strong>
                  <p>将把 <b>Python 源码与压缩 Trace</b> 发送到：</p>
                  <code>{host}</code>
                  <p>用途仅为生成视觉布局；该服务会同时收到你填写的 API Key。</p>
                  <button className="run-button" type="button" disabled={busy} onClick={confirm}>{busy ? '正在生成…' : '确认发送并生成'}</button>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
