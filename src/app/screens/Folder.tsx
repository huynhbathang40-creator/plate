import { useState } from 'react';
import { pickFolder, unlockFolder, type FolderState } from '../store/folder.ts';
import { useText } from '../strings.ts';

/** Shown instead of any screen until the Plate folder is open. */
export function Folder({ state }: { state: FolderState }) {
  const { t } = useText();
  const [failed, setFailed] = useState(false);
  const go = (f: () => Promise<void>) => () => {
    setFailed(false);
    f().catch(() => setFailed(true));
  };
  if (state.status === 'checking') return <p role="status">{t('app.loading')}</p>;
  if (state.status === 'unsupported')
    return (
      <>
        <h1>{t('folder.unsupported')}</h1>
        <p className="lead">{t('folder.unsupported.body')}</p>
      </>
    );
  const locked = state.status === 'locked';
  const key = locked ? 'folder.locked' : state.status === 'lost' ? 'folder.lost' : null;
  return (
    <>
      <h1>{key ? t(key, { name: state.name }) : t('folder.title')}</h1>
      <p className="lead">{key ? t(`${key}.body`) : t('folder.body')}</p>
      <div className="actions">
        <button type="button" className="btn" onClick={go(locked ? unlockFolder : pickFolder)}>
          {t(locked ? 'folder.open' : 'folder.pick')}
        </button>
        {locked && (
          <button type="button" className="text-btn" onClick={go(pickFolder)}>
            {t('folder.other')}
          </button>
        )}
      </div>
      {failed && (
        <p className="note" role="alert">
          {t('folder.failed')}
        </p>
      )}
    </>
  );
}
