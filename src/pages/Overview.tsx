import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LensHead, Term } from '../components/Depth';
import { SourceRef } from '../components/SourceRef';
import { HowToRead, Legend, SectionHead, Seg, SourceNote, VizActions } from '../components/ui';
import { useAtlas } from '../lib/data';
import { fmt } from '../lib/format';
import { useDocTitle } from '../lib/hooks';
import { ink } from '../lib/ink';
import { BarList } from '../viz/Charts';
import Hierarchy from '../viz/Hierarchy';
import YearBars from '../viz/YearBars';

const INDEPENDENT = /בתי המשפט|אכיפה והגבייה|הנהלת בתי/;

export default function Overview() {
  useDocTitle('מבט־על');
  const idx = useAtlas();
  const { atlas } = idx;
  const [size, setSize] = useState<'services' | 'facts'>('services');
  const treeRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { budget, goals, goalsNote } = atlas.ministry;
  const [year, setYear] = useState(budget?.year ?? '');

  const groups = useMemo(
    () =>
      atlas.groups.map((g) => {
        const units = atlas.units.filter((u) => u.group === g.id);
        return { g, units, services: units.reduce((s, u) => s + u.services.length, 0), withFacts: units.filter((u) => u.facts).length, facts: units.reduce((s, u) => s + u.facts, 0) };
      }),
    [atlas],
  );
  const leaves = atlas.units.map((u) => ({
    id: u.id,
    label: u.short,
    group: u.group,
    value: Math.max(1, size === 'services' ? u.services.length : u.facts),
    color: idx.group.get(u.group)!.color,
    tip: (
      <>
        <b>{u.name}</b>
        <span className="t-meta">
          {u.services.length} שירותים · {u.facts ? `${fmt(u.facts, 0)} נתונים פומביים` : 'לא נמצאו מספרים פומביים'}
        </span>
      </>
    ),
  }));
  const programs = budget ? budget.programs.filter((p) => p.amount[year] != null).sort((a, b) => b.amount[year] - a.amount[year]) : [];

  return (
    <div className="wrap page">
      <LensHead path="/overview" lede="קבוצות היחידות, המבנה, התקציב והיעדים שפורסמו. מכאן אפשר לצלול לכל יחידה." />

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
        {groups.map(({ g, units, services, withFacts, facts }) => (
          <Link key={g.id} to={'/units?group=' + g.id} className="card" style={{ borderTop: `5px solid ${g.color}` }}>
            <h3 style={{ color: ink(g.color) }}>{g.name}</h3>
            <p className="small muted" style={{ margin: '6px 0 12px', minHeight: 66 }}>
              {g.description}
            </p>
            <dl className="kv" style={{ margin: 0 }}>
              <dt>יחידות</dt>
              <dd className="num">{units.length}</dd>
              <dt>שירותים</dt>
              <dd className="num">{services}</dd>
              <dt>נתונים פומביים</dt>
              <dd>
                <span className="num">{fmt(facts, 0)}</span> <span className="tiny muted">(ב-{withFacts} יחידות)</span>
              </dd>
            </dl>
          </Link>
        ))}
      </div>

      <section className="section">
        <SectionHead title="המבנה: מהמשרד אל היחידות" sub="כל ענף הוא קבוצה, וכל נקודה היא יחידה.">
          <span className="only-wide row">
          <Seg
            label="גודל הנקודה לפי"
            value={size}
            onChange={setSize}
            options={[
              { id: 'services', label: 'מספר השירותים' },
              { id: 'facts', label: 'נתונים שפורסמו' },
            ]}
          />
          <VizActions target={() => treeRef.current} name="justice-atlas-structure" title="מבנה משרד המשפטים" source="אתר משרד המשפטים ופרסומי היחידות" />
          </span>
        </SectionHead>
        <div className="only-narrow">
          {atlas.groups.map((g) => (
            <div key={g.id} className="card">
              <h3 className="h4" style={{ color: g.color }}>{g.name}</h3>
              <div className="chips" style={{ marginTop: 8 }}>
                {atlas.units.filter((u) => u.group === g.id).map((u) => (
                  <Link key={u.id} to={'/unit/' + u.id} className="chip">{u.short}</Link>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="viz-frame only-wide" ref={treeRef}>
          <Hierarchy mode="tree" leaves={leaves} groups={atlas.groups.map((g) => ({ id: g.id, label: g.short, color: g.color }))} rootLabel="משרד המשפטים" height={760} onSelect={(id) => navigate('/unit/' + id)} ariaLabel="עץ רדיאלי של יחידות המשרד לפי קבוצה" />
          <Legend items={atlas.groups.map((g) => ({ label: g.name, color: g.color, shape: 'dot' }))} />
          <SourceNote source="פרסומי המשרד והיחידות; החלוקה לקבוצות היא של האטלס" note="גודל הנקודה מראה כמה שירותים או נתונים פורסמו, ולא כמה גדולה היחידה." />
        </div>
      </section>

      {budget && (
        <section className="section anchor" id="budget">
          <SectionHead
            title={`התקציב ב-${year}`}
            sub={
              <>
                תקציב נטו מקורי לפי תכנית, במיליוני ₪. זהו כל <Term t="סעיף 08">סעיף 08</Term>, כולל בתי המשפט.
              </>
            }
          >
            <label className="control">
              שנה
              <select value={year} onChange={(e) => setYear(e.target.value)}>
                {[...budget.years].reverse().map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          </SectionHead>
          <div className="grid budget-grid">
            <div className="card">
              <HowToRead>
                <ul>
                  <li>"תקציב מקורי" הוא הסכום שאושר בתחילת השנה. במהלך השנה הוא משתנה.</li>
                  <li>תכנית "מטה המשרד" כוללת יחידות מטה ויחידות נוספות שאין להן תכנית נפרדת.</li>
                  <li>מערכת בתי המשפט ורשות האכיפה והגבייה מתוקצבות בסעיף הזה, אבל אינן כפופות למנהל הכללי של המשרד.</li>
                </ul>
              </HowToRead>
              <BarList
                rows={programs.map((p) => {
                  const u = p.unit ? idx.unit.get(p.unit) : null;
                  return {
                    id: p.code,
                    label: (
                      <>
                        {p.name} <span className="tiny muted num">{p.code}</span>
                      </>
                    ),
                    value: p.amount[year],
                    display: `${fmt(p.amount[year])} מ׳ ₪`,
                    color: u ? idx.group.get(u.group)!.color : INDEPENDENT.test(p.name) ? '#9fb0bf' : '#64788A',
                    href: u ? '/unit/' + u.id : undefined,
                    sub: INDEPENDENT.test(p.name) ? 'יחידה עצמאית באחריות השר' : undefined,
                  };
                })}
              />
              <SourceRef k={budget.src} />
            </div>
            <div className="card">
              <h3 className="h4">סעיף 08 לאורך השנים</h3>
              <p className="small muted">תקציב נטו מקורי, במיליוני ₪</p>
              <YearBars values={Object.fromEntries(budget.years.filter((y) => budget.total[y] != null).map((y) => [y, { v: budget.total[y], src: budget.src }]))} color="var(--blue)" label="תקציב סעיף 08" unit="מיליון ₪" />
            </div>
          </div>
        </section>
      )}

      {goals.length > 0 && (
        <section className="section anchor" id="goals">
          <SectionHead title="היעדים שהמשרד פרסם" sub={goalsNote ?? 'כפי שפורסמו לציבור.'} />
          <div className="grid auto">
            {goals.map((g, i) => (
              <div key={g.goal} className="card">
                <div className="kicker">יעד {i + 1}</div>
                <h3 style={{ fontFamily: 'var(--serif)', fontSize: '1.2rem', margin: '6px 0 10px' }}>{g.goal}</h3>
                {g.directions.length > 0 && (
                  <ul className="small" style={{ margin: 0, paddingInlineStart: 18 }}>
                    {g.directions.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
          {[...new Set(goals.map((g) => g.src))].map((k) => (
            <SourceRef key={k} k={k} />
          ))}
        </section>
      )}
    </div>
  );
}
