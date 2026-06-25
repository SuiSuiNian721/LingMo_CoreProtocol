import { useMemo, useState } from 'react';

export type ApiConfiguration = { endpoint: string; model: string; apiKey: string };
type Props = {
  disabled?: boolean;
  configured: boolean;
  configuration?: ApiConfiguration | null;
  onSave: (configuration: ApiConfiguration) => void;
};

export function ApiSettings({ disabled = false, configured, configuration = null, onSave }: Props) {
  const [open, setOpen] = useState(false);
  const [endpoint, setEndpoint] = useState('https://api.openai.com/v1/chat/completions');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [prepared, setPrepared] = useState(false);
  const host = useMemo(() => {
    try { return new URL(endpoint).host; } catch { return '无效地址'; }
  }, [endpoint]);

  function close() {
    setOpen(false);
    setPrepared(false);
    setApiKey('');
  }

  function openSettings() {
    if (configuration) {
      setEndpoint(configuration.endpoint);
      setModel(configuration.model);
    }
    setApiKey('');
    setPrepared(false);
    setOpen(true);
  }

  function confirm() {
    onSave({ endpoint, model, apiKey: apiKey || configuration?.apiKey || '' });
    close();
  }

  return (
    <div className="api-settings">
      <button className="ghost-button" type="button" disabled={disabled} onClick={openSettings}>
        {configured ? 'AI 已配置' : 'AI 设置'}
      </button>
      {open && <div className="modal-backdrop" role="presentation">
        <section className="api-modal" role="dialog" aria-modal="true" aria-labelledby="api-title">
          <div className="panel-heading">
            <div><span className="panel-kicker">OPTIONAL / BYOK</span><h2 id="api-title">AI 设置</h2></div>
            <button className="icon-button" type="button" aria-label="关闭设置" onClick={close}>×</button>
          </div>
          <div className="api-form">
            <label>接口地址<input aria-label="接口地址" type="url" value={endpoint} onChange={(event) => { setEndpoint(event.target.value); setPrepared(false); }} /></label>
            <label>模型名称<input aria-label="模型名称" value={model} onChange={(event) => { setModel(event.target.value); setPrepared(false); }} placeholder="例如 gpt-4.1-mini" /></label>
            <label>API Key<input aria-label="API Key" type="password" value={apiKey} placeholder={configuration ? '已保存；留空继续使用' : undefined} onChange={(event) => { setApiKey(event.target.value); setPrepared(false); }} autoComplete="off" /></label>
            <p className="privacy-copy">配置只保存在当前页面内存中；刷新页面后清除，不写入浏览器存储。</p>
            {!prepared ? <button className="run-button" type="button" disabled={!endpoint || !model || (!apiKey && !configuration?.apiKey)} onClick={() => setPrepared(true)}>准备保存</button> :
              <div className="consent-box">
                <strong>发送前确认</strong>
                <p>会把 <b>Python 源码或数学问题</b> 发送到：</p><code>{host}</code>
                <p>用于 AI 预审、工具计划与动画场景生成；该服务也会收到你填写的 API Key。</p>
                <button className="run-button" type="button" onClick={confirm}>确认发送并保存</button>
              </div>}
          </div>
        </section>
      </div>}
    </div>
  );
}
