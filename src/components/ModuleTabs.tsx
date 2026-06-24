export type ModuleId = 'algorithm' | 'integral';

export function ModuleTabs({ value, onChange }: { value: ModuleId; onChange: (value: ModuleId) => void }) {
  return <div className="module-tabs" role="tablist" aria-label="实验模块">
    <button role="tab" aria-selected={value === 'algorithm'} onClick={() => onChange('algorithm')}>算法代码</button>
    <button role="tab" aria-selected={value === 'integral'} onClick={() => onChange('integral')}>数学积分</button>
  </div>;
}
