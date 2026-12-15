import { useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { LensHead } from '../components/Depth';
import { SourcesOf } from '../components/SourceRef';
import { HowToRead, Legend, SectionHead, SourceNote, VizActions } from '../components/ui';
import { useAtlas } from '../lib/data';
import { fmt, fmtCompact, fmtPct } from '../lib/format';
import { useDocTitle, useQueryState } from '../lib/hooks';
import { METRIC_KEYS, METRIC_LABEL } from '../lib/labels';
import type { Service } from '../lib/types';
import { BarList, Scatter } from '../viz/Charts';

const link = (s: Service) => `/unit/${s.unit}#svc-${s.id.split(':')[1]}`;

const unitCount = (n: number) => (n > 1 ? n + ' יחידות' : 'יחידה אחת');

export default function Activity() {
  useDocTitle('פעילות');
  const idx = useAtlas();
  const { atlas } = idx;
  const [a, setA] = useQueryState('a', '');
  const [year, setYear] = useQueryState('year', atlas.years.last);
  const [sel, setSel] = useQueryState('sel', '');
  const ref = useRef<HTMLDivElement>(null);

  const years = useMemo(() => {
    const n = new Map<string, number>();
    idx.services.forEach((s) => Object.entries(s.metrics.opened ?? {}).forEach(([y, v]) => !v.partial && n.set(y, (n.get(y) ?? 0) + 1)));
    return [...n.entries()].filter(([, c]) => c > 4).map(([y]) => y).sort().reverse();
  }, [idx]);

  const services = idx.services.filter((s) => !a || s.activity === a);
  const colorOf = (s: Service) => idx.group.get(idx.unit.get(s.unit)!.group)!.color;
  const ranked = services
    .flatMap((s) => {
      const k = s.metrics.opened?.[year] ? 'opened' : s.metrics.closed?.[year] ? 'closed' : null;
      return k ? [{ s, k: k as 'opened' | 'closed', v: s.metrics[k]![year] }] : [];
    })
    .sort((p, q) => q.v.v - p.v.v);
  const points = services
    .filter((s) => s.cr[year] != null)
    .map((s) => {
      const u = idx.unit.get(s.unit)!;
      const x = s.metrics.opened![year].v;
      return {
        id: s.id, x, y: s.cr[year], color: colorOf(s), label: s.name, r: s.id === sel ? 9 : 6.5,
        tip: (
          <>
            <b>{s.name}</b>
            <span className="t-meta">
              {u.short} · התקבלו {fmt(x, 0)} · הסתיימו {fmt(s.metrics.closed![year].v, 0)} · שיעור סגירה {fmtPct(s.cr[year])}
            </span>
          </>
        ),
      };
    });
  const selected = sel ? idx.service.get(sel) : undefined;

  const actCounts = atlas.activities
    .map((x) => {
      const ss = idx.services.filter((s) => s.activity === x.id);
      return { x, n: ss.length, withData: ss.filter((s) => s.hasData).length, units: new Set(ss.map((s) => s.unit)).size };
    })
    .filter((r) => r.n > 0)
    .sort((p, q) => q.n - p.n);

  const csv = () => [
    ['שירות', 'יחידה', 'סוג פעילות', 'שנה', ...METRIC_KEYS.map((k) => METRIC_LABEL[k]), 'שיעור סגירה %', 'מקור'],
    ...services.filter((s) => METRIC_KEYS.some((k) => s.metrics[k]?.[year])).map((s) => {
      const src = METRIC_KEYS.map((k) => s.metrics[k]?.[year]?.src).find(Boolean);
      return [s.name, idx.unit.get(s.unit)!.short, idx.activity.get(s.activity)?.name ?? '', year, ...METRIC_KEYS.map((k) => s.metrics[k]?.[year]?.v ?? ''), s.cr[year] != null ? Math.round(s.cr[year] * 10) / 10 : '', src ? idx.source.get(src)!.url : ''];
    }),
  ];

  return (
    <div className="wrap page">
      <LensHead path="/activity" lede="כמה בקשות, תיקים ותלונות הגיעו ליחידות, וכמה מהם הסתיימו. כל המספרים מדוחות וממאגרים שפורסמו לציבור." />

      <div className="toolbar">
        <label className="control">
          סוג פעילות
          <select value={a} onChange={(e) => setA(e.target.value)}>
            <option value="">כל הסוגים</option>
            {atlas.activities.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label className="control">
          שנה
          <select value={year} onChange={(e) => setYear(e.target.value)}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <span className="spacer" />
        <VizActions target={() => ref.current} name={`justice-atlas-activity-${year}`} title={`היקף הפעילות של שירותי משרד המשפטים, ${year}`} source="דוחות רשמיים ומאגרי data.gov.il" csv={csv} />
      </div>

      <div className="split">
        <div className="viz-frame" ref={ref}>
          <h2 className="h3">השירותים עם ההיקף הגדול ביותר, {year}</h2>
          <HowToRead>
            <ul>
              <li>כל שורה היא שירות. האורך הוא מספר הבקשות, התיקים או הפעולות שפורסמו לאותה שנה.</li>
              <li>כל יחידה סופרת משהו אחר: תיק, בקשה, רישום או החלטה. לכן אפשר לקרוא כל שורה לבדה, אבל לא לחבר את השורות.</li>
              <li>מוצגים רק שירותים שנמצא להם מספר פומבי. שירות שחסר כאן לא בהכרח קטן.</li>
            </ul>
          </HowToRead>
          {ranked.length ? (
            <BarList
              rows={ranked.slice(0, 20).map(({ s, k, v }) => ({ id: s.id, label: s.name, value: v.v, display: fmt(v.v, 0), sub: `${idx.unit.get(s.unit)!.short} · ${s.counts[k]}`, color: colorOf(s) }))}
              onPick={(id) => setSel(id === sel ? '' : id)}
              selected={sel || null}
            />
          ) : (
            <div className="empty">לא נמצאו נתונים פומביים ל-{year} בסוג הפעילות הזה. נסו שנה אחרת.</div>
          )}
          <Legend items={atlas.groups.map((g) => ({ label: g.name, color: g.color, shape: 'dot' }))} />
          <SourceNote source="דוחות רשמיים של המשרד ומאגרי data.gov.il. המקור של כל מספר מופיע בדף השירות" period={year} note={`ל-${ranked.length} מתוך ${services.length} השירותים נמצא מספר לשנה הזו.`} />
        </div>
        <aside className="card panel" aria-live="polite">
          {selected ? (
            <div>
              <span className="tag">{idx.activity.get(selected.activity)?.name}</span>
              <h3 style={{ margin: '10px 0 4px' }}>{selected.name}</h3>
              <Link to={'/unit/' + selected.unit}>{idx.unit.get(selected.unit)!.name}</Link>
              <p className="small" style={{ marginTop: 8 }}>{selected.text}</p>
              <table style={{ marginTop: 12 }}>
                <tbody>
                  {METRIC_KEYS.map((k) =>
                    selected.metrics[k]?.[year] ? (
                      <tr key={k}>
                        <td>{selected.counts[k]}</td>
                        <td className="n">{fmt(selected.metrics[k]![year].v)}</td>
                      </tr>
                    ) : null,
                  )}
                  {selected.cr[year] != null && (
                    <tr>
                      <td>שיעור סגירה</td>
                      <td className="n">{fmtPct(selected.cr[year])}</td>
                    </tr>
                  )}
                </tbody>
              </table>
              <SourcesOf values={METRIC_KEYS.flatMap((k) => (selected.metrics[k]?.[year] ? [selected.metrics[k]![year]] : []))} />
              <Link to={link(selected)} className="btn primary" style={{ width: '100%', justifyContent: 'center', marginTop: 14 }}>
                לכל נתוני השירות
              </Link>
            </div>
          ) : (
            <div className="panel-empty">
              <h3 style={{ marginBottom: 8 }}>בחרו שירות</h3>
              <p>לחצו על שורה כדי לראות מה בדיוק נספר, ומאיזה פרסום המספר הגיע.</p>
            </div>
          )}
        </aside>
      </div>

      <section className="section">
        <SectionHead title="כמה נפתח, וכמה הסתיים" sub="שיעור הסגירה: כמה תיקים הסתיימו לעומת כמה נפתחו באותה שנה. מחושב באטלס, ורק כששני המספרים מאותו פרסום." />
        {points.length ? (
          <div className="viz-frame">
            <HowToRead>
              <ul>
                <li>ציר אופקי: כמה תיקים או בקשות התקבלו, בסולם שבו כל קו הוא פי 10. מימין מעט, משמאל הרבה.</li>
                <li>מעל הקו המקווקו (100%) הסתיימו יותר תיקים ממה שנפתחו באותה שנה. חלק מהם נפתחו בשנים קודמות.</li>
              </ul>
            </HowToRead>
            <Scatter points={points} xLabel={`התקבלו ב-${year}`} yLabel="שיעור סגירה" logX height={380} refY={100} yFmt={(v) => v + '%'} xFmt={fmtCompact} onPick={(id) => setSel(id === sel ? '' : id)} selected={sel || null} ariaLabel="פיזור שירותים: היקף מול שיעור סגירה" />
            <SourceNote source="חישוב של האטלס מתוך דוחות ומאגרים פומביים" period={year} note={`${points.length} שירותים פרסמו גם כמה התקבל וגם כמה הסתיים.`} />
          </div>
        ) : (
          <div className="empty">לא נמצאו ל-{year} שירותים שפרסמו גם כמה התקבל וגם כמה הסתיים.</div>
        )}
      </section>

      <section className="section">
        <SectionHead title="סוגי הפעילות" sub="כמה שירותים יש מכל סוג. סופרים שירותים, לא היקפים. לחצו על סוג כדי לסנן את העמוד." />
        <div className="card">
          <BarList rows={actCounts.map((r) => ({ id: r.x.id, label: r.x.name, value: r.n, display: `${r.n} שירותים`, sub: `${unitCount(r.units)} · ל-${r.withData} שירותים נמצא מספר פומבי`, color: r.x.id === a ? 'var(--gold)' : '#2459A6' }))} onPick={(id) => setA(id === a ? '' : id)} selected={a || null} />
          <SourceNote source="פרסומי היחידות; סיווג אוטומטי של האטלס לפי מילות מפתח בשם השירות" />
        </div>
      </section>
    </div>
  );
}
