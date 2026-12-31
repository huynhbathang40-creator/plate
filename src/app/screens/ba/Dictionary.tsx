// Data dictionary: Plate knows the name, type and gaps of every column; the person writes what it means.
import { Link } from 'react-router';
import type { Project } from '../../../contracts/project.ts';
import { kpiColumns } from '../../lib/ba.ts';
import { useStore } from '../../store/observable.ts';
import { updateBa, work } from '../../store/work.ts';
import { useText } from '../../strings.ts';
import { Form } from './parts.tsx';

export function Dictionary({ project }: { project: Project }) {
  const { t, pct } = useText();
  const { profile, cleanProfile, busy } = useStore(work);
  // KPIs use the cleaned table, so its names and types come first when it exists.
  const p = cleanProfile ?? profile;
  return (
    <Form id="dict" next={{ to: `/p/${project.slug}/clean`, name: t('step.clean') }}>
      {(ba) => {
        if (!p)
          return busy ? (
            <p role="status">{t(`busy.${busy}`)}</p>
          ) : (
            <div className="actions">
              <p>{t('dict.nodata')}</p>
              <Link to={`/p/${project.slug}/data`}>{t('data.pick')}</Link>
            </div>
          );
        const used = kpiColumns(ba);
        const has = (c: string) => (ba.dictionary[c] ?? '').trim() !== '';
        return (
          <>
            <p className="meta count">{t('dict.count', { n: p.columns.filter((c) => has(c.name)).length, total: p.columns.length })}</p>
            <div className="scroll dict">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t('dict.column')}</th>
                    <th scope="col">{t('dict.type')}</th>
                    <th scope="col" className="num">{t('dict.missing')}</th>
                    <th scope="col">{t('dict.meaning')}</th>
                  </tr>
                </thead>
                <tbody>
                  {p.columns.map((c) => (
                    <tr key={c.name}>
                      <th scope="row">
                        {c.name}
                        {used.includes(c.name) && <span className="small">{t('dict.used')}</span>}
                      </th>
                      <td>{t(`dtype.${c.dominant_type}`)}</td>
                      <td className="num">{pct(p.rows === 0 ? 0 : c.missing / p.rows)}</td>
                      <td>
                        <input
                          type="text"
                          aria-label={`${t('dict.meaning')}: ${c.name}`}
                          maxLength={300}
                          value={ba.dictionary[c.name] ?? ''}
                          onChange={(e) => updateBa((b) => ({ ...b, dictionary: { ...b.dictionary, [c.name]: e.target.value } }))}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        );
      }}
    </Form>
  );
}
