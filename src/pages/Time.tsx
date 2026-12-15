import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LensHead } from '../components/Depth';
import { SourceRef } from '../components/SourceRef';
import { HowToRead, Legend, SectionHead, SourceNote, VizActions } from '../components/ui';
import { useAtlas } from '../lib/data';
import { fmt, fmtSigned } from '../lib/format';
import { useDocTitle, useQueryState } from '../lib/hooks';
import { METRIC_KEYS } from '../lib/labels';
import type { MetricKey, Service } from '../lib/types';
import { Slope, SLOPE_CLIP } from '../viz/Charts';
import YearBars from '../viz/YearBars';

const MIN_YEARS = 4;
/** כמה שינויים מוצגים לפני "להציג הכול" */
const FIRST = 12;

export default function Time() {
  useDocTitle('זמן');
  const idx = useAtlas();
  const { atlas } = idx;
  const { last, prev } = atlas.years;
  const [groupF, setGroupF] = useQueryState('group', '');
  const [sel, setSel] = useQueryState('sel', '');
  const ref = useRef<HTMLDivElement>(null);
  const [all, setAll] = useState(false);
  const inGroup = (s: Service) => !groupF || idx.unit.get(s.unit)!.group === groupF;

  const changes = useMemo(
    () =>
      idx.services
        .filter((s) => s.change != null && s.span?.[0] === prev && s.span[1] === last && s.latest)
        .filter(inGroup)
        .map((s) => {
          const m = s.metrics[s.latest!.metric]!;
          return { s, u: idx.unit.get(s.unit)!, a: m[prev].v, b: m[last].v, ch: s.change! };
        }),
    [idx, groupF], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const rows = changes.map(({ s, u, a, b, ch }) => ({
    id: s.id, label: s.name, a, b, color: idx.group.get(u.group)!.color,
    tip: (
      <>
        <b>{s.name}</b>
        <span className="t-meta">
          {u.short} · {fmt(a, 0)} ← {fmt(b, 0)} ({fmtSigned(ch)})
        </span>
      </>
    ),
  }));
  // שינוי באחוזים מטעה כשהמספרים קטנים, ולכן הרשימות הצדדיות מתחילות ממאה
  const steady = changes.filter((c) => c.a >= 100 && !/בקירוב|בערך/.test(c.s.counts[c.s.latest!.metric] ?? ''));
  const up = steady.filter((c) => c.ch > 0).sort((x, y) => y.ch - x.ch).slice(0, 6);
  const down = steady.filter((c) => c.ch < 0).sort((x, y) => x.ch - y.ch).slice(0, 6);

  const long = idx.services
    .filter(inGroup)
    .flatMap((s) => {
      const k = METRIC_KEYS.map((x): [MetricKey, number] => [x, Object.keys(s.metrics[x] ?? {}).length]).sort((p, q) => q[1] - p[1])[0];
      return k[1] >= MIN_YEARS ? [{ s, k: k[0], n: k[1] }] : [];
    })
    .sort((p, q) => (q.s.latest?.v ?? 0) - (p.s.latest?.v ?? 0));
  const timeline = atlas.ministry.timeline.filter((t) => !groupF || (t.unit && idx.unit.get(t.unit)!.group === groupF));

  return (
    <div className="wrap page">
      <LensHead path="/time" lede="מה השתנה משנה לשנה, מה המאגרים מספרים לאורך זמן, ואילו חוקים, גופים ושירותים חדשים נולדו." />

      <div className="toolbar">
        <label className="control">
          קבוצת יחידות
          <select value={groupF} onChange={(e) => setGroupF(e.target.value)}>
            <option value="">כל הקבוצות</option>
            {atlas.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <span className="spacer" />
        <VizActions target={() => ref.current} name={`justice-atlas-change-${prev}-${last}`} title={`שינוי בהיקף השירותים, ${last}←${prev}`} source="דוחות רשמיים ומאגרי data.gov.il" csv={() => [['שירות', 'יחידה', 'מה נספר', prev, last, 'שינוי %'], ...changes.map((c) => [c.s.name, c.u.short, c.s.counts[c.s.latest!.metric] ?? '', c.a, c.b, Math.round(c.ch * 10) / 10])]} />
      </div>

      <section>
        <SectionHead title={`השינוי בהיקף, מ-${prev} ל-${last}`} sub="כל קו הוא שירות. נקודת המוצא היא 100, ולכן אפשר להשוות שירותים בגדלים שונים." />
        <div className="two-col">
          <div className="viz-frame" ref={ref}>
            <HowToRead>
              <ul>
                <li>מימין: {prev}, שבה כל השירותים מתחילים ב-100. משמאל: {last}. קו שעולה פירושו שהמספר גדל.</li>
                <li>שינויים חריגים (מעל {SLOPE_CLIP}) נחתכים בקצה הציר. הערך המדויק מופיע בריחוף ובטבלה להורדה.</li>
                <li>שינוי חד יכול לנבוע גם משינוי בחוק, בהגדרה או באופן הרישום, ולא רק משינוי בביקוש.</li>
              </ul>
            </HowToRead>
            {rows.length ? <Slope rows={rows} aLabel={prev} bLabel={last} onPick={(id) => setSel(id === sel ? '' : id)} selected={sel || null} ariaLabel={`שינוי בהיקף השירותים בין ${prev} ל-${last}`} /> : <div className="empty">בקבוצה הזו לא נמצאו מספרים פומביים לשתי השנים.</div>}
            <Legend items={atlas.groups.map((g) => ({ label: g.name, color: g.color, shape: 'line' }))} />
            <SourceNote source="דוחות רשמיים ומאגרי data.gov.il" period={`${prev}–${last}`} note={`${rows.length} שירותים עם מספר פומבי בשתי השנים.`} />
          </div>
          <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
            {[
              { title: 'הגידול החד ביותר', list: up },
              { title: 'הירידה החדה ביותר', list: down },
            ].map((b) => (
              <div key={b.title} className="card">
                <h3 className="h4">{b.title}</h3>
                <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                  {b.list.map((c) => (
                    <button key={c.s.id} type="button" className="change-row" aria-pressed={c.s.id === sel} onClick={() => setSel(c.s.id === sel ? '' : c.s.id)}>
                      <span className="small">
                        {c.s.name}
                        <span className="sub muted tiny">{c.u.short}</span>
                      </span>
                      <b className="num small" style={{ color: c.ch >= 0 ? 'var(--blue)' : 'var(--bad)' }}>
                        {fmtSigned(c.ch)}
                      </b>
                    </button>
                  ))}
                  {!b.list.length && <p className="small muted">אין בסינון הזה.</p>}
                </div>
              </div>
            ))}
            <p className="tiny muted" style={{ margin: 0 }}>
              הרשימות כוללות רק שירותים שהמספר שלהם ב-{prev} היה 100 לפחות, כי במספרים קטנים כל שינוי נראה גדול. מספרים שפורסמו בקירוב לא נכללים.
            </p>
          </div>
        </div>
      </section>

      {long.length > 0 && (
        <section className="section" id="long">
          <SectionHead title="לאורך השנים" sub={`שירותים שנמצאו להם מספרים ל-${MIN_YEARS} שנים ומעלה, רובם ממאגרים פתוחים שמתעדכנים כל הזמן.`} />
          <div className="grid auto">
            {long.map(({ s, k }) => {
              const u = idx.unit.get(s.unit)!;
              return (
                <div key={s.id} className="card">
                  <Link to={`/unit/${u.id}#svc-${s.id.split(':')[1]}`} className="h4" style={{ color: 'var(--ink)', fontWeight: 700 }}>
                    {s.name}
                  </Link>
                  <div className="tiny muted" style={{ marginBottom: 8 }}>
                    {u.short} · {s.counts[k]}
                  </div>
                  <YearBars values={s.metrics[k]!} color={idx.group.get(u.group)!.color} label={s.counts[k] ?? s.name} />
                  {s.caveat && <p className="tiny muted" style={{ margin: '6px 0 0' }}>{s.caveat}</p>}
                  <SourceRef k={Object.values(s.metrics[k]!)[0].src} />
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="section" id="timeline">
        <SectionHead title="מה חדש" sub="חוקים, גופים ושירותים חדשים, כפי שפורסמו לציבור." />
        {timeline.length ? (
          <ol className="timeline">
            {(all ? timeline : timeline.slice(0, FIRST)).map((t, i) => (
              <li key={i}>
                <b className="num">{t.when}</b>
                {t.unit && (
                  <Link to={'/unit/' + t.unit} className="tiny" style={{ marginInlineStart: 8 }}>
                    {idx.unit.get(t.unit)!.short}
                  </Link>
                )}
                <div>{t.text}</div>
                <SourceRef k={t.src} />
              </li>
            ))}
          </ol>
        ) : (
          <div className="empty">לא נמצאו שינויים שפורסמו בקבוצה הזו.</div>
        )}
        {!all && timeline.length > FIRST && (
          <button type="button" className="btn more-row" onClick={() => setAll(true)}>
            להציג את כל {timeline.length} השינויים
          </button>
        )}
      </section>
    </div>
  );
}
