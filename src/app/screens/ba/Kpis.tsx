// KPI definitions. The person writes what a KPI means; its value always comes from the engine and the cleaned data.
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { MAX_KPIS, type Kpi, type KpiCalc } from '../../../contracts/ba.ts';
import type { ColumnProfile } from '../../../contracts/profile.ts';
import type { Project } from '../../../contracts/project.ts';
import { engine } from '../../engine-client.ts';
import { focusColumns, groupColumns } from '../../lib/analysis.ts';
import { isShare, kpiGap, newId, targetMet } from '../../lib/ba.ts';
import { measureChoices, measureKey } from '../../lib/measure.ts';
import { NeedsClean } from '../../parts.tsx';
import { useStore } from '../../store/observable.ts';
import { updateBa, work } from '../../store/work.ts';
import { useText, type Key } from '../../strings.ts';
import { Form } from './parts.tsx';

const change = (id: string, patch: Partial<Kpi>) => updateBa((b) => ({ ...b, kpis: b.kpis.map((k) => (k.id === id ? { ...k, ...patch } : k)) }));
/** Another calculation makes the old value wrong, so it goes at once. */
const recalc = (k: Kpi, calc: Partial<KpiCalc>) => change(k.id, { calc: { ...k.calc, ...calc }, value: null });

export function Kpis({ project }: { project: Project }) {
  const { t } = useText();
  const { cleanProfile, version } = useStore(work);
  const cols = cleanProfile?.columns;
  if (!cols) return <NeedsClean project={project} />;
  const add = () => {
    const id = newId();
    const a = project.analysis;
    const calc: KpiCalc = a ? { agg: a.agg, column: a.column, threshold: a.threshold, focus: a.focus } : { agg: 'count', column: null, threshold: null, focus: null };
    flushSync(() => updateBa((b) => ({ ...b, kpis: [...b.kpis, { id, name: '', meaning: '', unit: '', direction: '', target: null, calc, value: null }] })));
    document.getElementById(`${id}-name`)?.focus();
  };
  return (
    <Form id="kpi" lead={t('kpi.lead', { max: MAX_KPIS })} next={{ to: `/p/${project.slug}/dashboard`, name: t('step.dashboard') }}>
      {(ba) => (
        <>
          <ul className="rows">
            {ba.kpis.map((k, i) => <Row key={k.id} k={k} n={i + 1} cols={cols} version={version} />)}
          </ul>
          <div className="row-add">
            {ba.kpis.length < MAX_KPIS && <button type="button" className="text-btn" onClick={add}>{t('kpi.add')}</button>}
          </div>
        </>
      )}
    </Form>
  );
}

function Row({ k, n, cols, version }: { k: Kpi; n: number; cols: readonly ColumnProfile[]; version: number }) {
  const { t, num, pct } = useText();
  const [failed, setFailed] = useState(false);
  const { id, calc, value } = k;
  const by = (groupColumns(cols)[0] ?? cols[0])?.name;
  useEffect(() => {
    if (value !== null || by === undefined) return;
    let live = true;
    // The comparison already returns the total of all groups; the KPI is that total.
    engine
      .compare({ ...calc, by })
      .then((r) => {
        if (!live) return;
        setFailed(false);
        change(id, { value: { value: r.total.value, n: r.total.n } });
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [id, calc, value, by, version]);

  const share = isShare(calc);
  const show = (v: number) => (share ? pct(v) : `${num(v, Number.isInteger(v) || Math.abs(v) >= 1000 ? 0 : 2)}${k.unit.trim() ? ` ${k.unit.trim()}` : ''}`);
  const choices = measureChoices(cols);
  const known = choices.some((c) => measureKey(c) === measureKey(calc));
  const label = (c: Pick<KpiCalc, 'agg' | 'column'>) => t(`an.opt.${c.agg}` as Key, { column: c.column ?? '' });
  const gap = kpiGap(k);
  const met = targetMet(k);
  const one = t('kpi.one', { n });
  return (
    <li className="kpi">
      <div role="group" aria-label={one} className="row-fields">
        <label className="field">
          <span className="small">{t('kpi.name')}</span>
          <input id={`${id}-name`} type="text" maxLength={300} value={k.name} onChange={(e) => change(id, { name: e.target.value })} />
        </label>
        <label className="field wide">
          <span className="small">{t('kpi.meaning')}</span>
          <textarea rows={2} maxLength={300} value={k.meaning} onChange={(e) => change(id, { meaning: e.target.value })} />
        </label>
        <label className="field">
          <span className="small">{t('kpi.calc')}</span>
          <select
            value={measureKey(calc)}
            onChange={(e) => {
              const c = choices.find((x) => measureKey(x) === e.target.value);
              // A target in per cent means nothing for a total, so it does not follow to another calculation.
              if (c) change(id, { calc: { ...calc, ...c }, value: null, ...(isShare({ ...calc, ...c }) === share ? {} : { target: null }) });
            }}
          >
            {!known && <option value={measureKey(calc)}>{t('kpi.gone', { column: calc.column ?? '' })}</option>}
            {choices.map((c) => <option key={measureKey(c)} value={measureKey(c)}>{label(c)}</option>)}
          </select>
        </label>
        {calc.agg === 'share_above' && <NumberField label={t('an.threshold')} value={calc.threshold} onChange={(v) => v !== null && recalc(k, { threshold: v })} />}
        <Focus k={k} cols={cols} />
        {!share && (
          <label className="field">
            <span className="small">{t('kpi.unit')}</span>
            <input type="text" maxLength={40} value={k.unit} onChange={(e) => change(id, { unit: e.target.value })} />
          </label>
        )}
        <label className="field">
          <span className="small">{t('kpi.direction')}</span>
          <select value={k.direction} onChange={(e) => change(id, { direction: e.target.value as Kpi['direction'] })}>
            <option value="">{t('kpi.direction.none')}</option>
            <option value="up">{t('kpi.direction.up')}</option>
            <option value="down">{t('kpi.direction.down')}</option>
          </select>
        </label>
        <NumberField label={t(share ? 'kpi.target.pct' : 'kpi.target')} value={k.target} onChange={(target) => change(id, { target })} />
      </div>
      <div className="kpi-value" aria-live="polite">
        {failed && value === null ? (
          <p className="field-error">{t('kpi.failed')}</p>
        ) : value === null ? (
          <p className="small">{t('kpi.wait')}</p>
        ) : value.value === null ? (
          <p className="field-error">{t('kpi.empty')}</p>
        ) : (
          <>
            <p className="big">{show(value.value)}</p>
            <p className="small">
              {t('kpi.rows', { n: value.n })}
              {met !== null && `. ${t(met ? 'kpi.met' : 'kpi.unmet')}`}
            </p>
          </>
        )}
      </div>
      <div className="row-foot">
        <span className="field-error">{gap ? t(`kpi.gap.${gap}`) : ''}</span>
        <button type="button" className="text-btn" aria-label={`${t('ba.remove')} ${one}`} onClick={() => updateBa((b) => ({ ...b, kpis: b.kpis.filter((x) => x.id !== id) }))}>
          {t('ba.remove')}
        </button>
      </div>
    </li>
  );
}

/** Keeps what is being typed ("-", "1.") until it is a number. */
function NumberField({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="field">
      <span className="small">{label}</span>
      <input
        type="number"
        step="any"
        value={draft ?? (value === null ? '' : String(value))}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          setDraft(e.target.value);
          const v = e.target.valueAsNumber;
          if (Number.isFinite(v)) onChange(v);
          else if (e.target.value === '' && !e.target.validity.badInput) onChange(null);
        }}
      />
    </label>
  );
}

function Focus({ k, cols }: { k: Kpi; cols: readonly ColumnProfile[] }) {
  const { t } = useText();
  const focus = k.calc.focus;
  const [column, setColumn] = useState(focus?.column ?? '');
  const [values, setValues] = useState<{ column: string; list: string[] } | null>(null);
  useEffect(() => {
    if (!column) return;
    let live = true;
    engine
      .columnValues({ column })
      .then((r) => live && setValues({ column, list: r.values }))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [column]);
  const list = values?.column === column ? values.list : focus ? [focus.value] : [];
  return (
    <>
      <label className="field">
        <span className="small">{t('an.focus')}</span>
        <select
          value={column}
          onChange={(e) => {
            setColumn(e.target.value);
            if (focus) recalc(k, { focus: null });
          }}
        >
          <option value="">{t('an.focus.none')}</option>
          {focusColumns(cols).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
        </select>
      </label>
      {column && (
        <label className="field">
          <span className="small">{column}</span>
          <select value={focus?.column === column ? focus.value : ''} onChange={(e) => recalc(k, { focus: e.target.value === '' ? null : { column, value: e.target.value } })}>
            <option value="">{t('an.focus.pick')}</option>
            {list.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
      )}
    </>
  );
}
