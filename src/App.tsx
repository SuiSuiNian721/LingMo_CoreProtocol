import { useState } from 'react';
import { requestCodeReview, type CodeReviewRequest } from './ai/reviewClient';
import { AlgorithmWorkspace } from './algorithm/AlgorithmWorkspace';
import { ApiSettings, type ApiConfiguration } from './components/ApiSettings';
import { ModuleTabs, type ModuleId } from './components/ModuleTabs';
import { IntegralWorkspace } from './math/components/IntegralWorkspace';
import type { PythonRunner } from './runtime/PythonRunner';

type RunnerLike = Pick<PythonRunner, 'run' | 'dispose'>;
type Props = { runner?: RunnerLike; reviewCode?: (input: CodeReviewRequest) => ReturnType<typeof requestCodeReview> };

export default function App({ runner, reviewCode }: Props) {
  const [moduleId, setModuleId] = useState<ModuleId>('algorithm');
  const [apiConfiguration, setApiConfiguration] = useState<ApiConfiguration | null>(null);
  return <main className="app-shell">
    <header className="topbar">
      <div className="brand-mark">Py<span>→</span>Motion</div>
      <ModuleTabs value={moduleId} onChange={setModuleId} />
      <div className="topbar-actions"><ApiSettings configured={apiConfiguration !== null} configuration={apiConfiguration} onSave={setApiConfiguration} /></div>
    </header>
    {moduleId === 'algorithm'
      ? <AlgorithmWorkspace apiConfiguration={apiConfiguration} runner={runner} reviewCode={reviewCode} />
      : <IntegralWorkspace apiConfiguration={apiConfiguration} />}
  </main>;
}
