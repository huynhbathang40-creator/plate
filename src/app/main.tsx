import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import './styles.css';
import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes, useParams } from 'react-router';
import { ErrorNote, Header } from './parts.tsx';
import { Analysis } from './screens/Analysis.tsx';
import { Clean } from './screens/Clean.tsx';
import { Dashboard } from './screens/Dashboard.tsx';
import { Data } from './screens/Data.tsx';
import { Folder } from './screens/Folder.tsx';
import { Projects } from './screens/Projects.tsx';
import { Question } from './screens/Question.tsx';
import { folder, restoreFolder } from './store/folder.ts';
import { useStore } from './store/observable.ts';
import { dismissFileError, openProject, work } from './store/work.ts';
import { useText } from './strings.ts';

function ProjectScreen({ step }: { step: 'question' | 'data' | 'clean' | 'analysis' | 'dashboard' }) {
  const slug = useParams().slug ?? '';
  const s = useStore(work);
  const { t } = useText();
  useEffect(() => {
    void openProject(slug);
  }, [slug]);
  useEffect(dismissFileError, [step]);
  const project = s.slug === slug ? s.project : null;
  return (
    <>
      <Header {...(project ? { project } : {})} current={step} />
      <main className="wrap">
        {!project && s.error && <ErrorNote error={s.error} />}
        {!project && !s.error && <p role="status">{t('busy.open')}</p>}
        {project && step === 'question' && <Question key={slug} project={project} />}
        {project && step === 'data' && <Data key={slug} project={project} />}
        {project && step === 'clean' && <Clean key={slug} project={project} />}
        {project && step === 'analysis' && <Analysis key={slug} project={project} />}
        {project && step === 'dashboard' && <Dashboard key={slug} project={project} />}
      </main>
    </>
  );
}

const page = (el: React.ReactNode) => (
  <>
    <Header />
    <main className="wrap">{el}</main>
  </>
);

function App() {
  const f = useStore(folder);
  if (f.status !== 'ready') return page(<Folder state={f} />);
  return (
    <Routes>
      <Route path="/" element={page(<Projects />)} />
      <Route path="/new" element={page(<Question />)} />
      <Route path="/p/:slug/question" element={<ProjectScreen step="question" />} />
      <Route path="/p/:slug/data" element={<ProjectScreen step="data" />} />
      <Route path="/p/:slug/clean" element={<ProjectScreen step="clean" />} />
      <Route path="/p/:slug/analysis" element={<ProjectScreen step="analysis" />} />
      <Route path="/p/:slug/dashboard" element={<ProjectScreen step="dashboard" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

// Keeps the 34 MB engine on the device, so later visits are quick and work without a connection.
if (import.meta.env.PROD) void navigator.serviceWorker?.register('./sw.js').catch(() => undefined);
void restoreFolder();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
