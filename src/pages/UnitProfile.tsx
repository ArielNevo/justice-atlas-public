import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Empty, Icon, PopulationChip, SectionHead, ShareButton, SourceNote, Stat, TopicChip, UnitChip, ValueChip } from '../components/ui';
import { relatedUnits, useAtlas } from '../lib/data';
import { downloadCSV } from '../lib/exporting';
import { fmt, fmtPct, fmtSigned, showValue } from '../lib/format';
import { useDocTitle } from '../lib/hooks';
import { METRIC_KEYS, SOURCE_KIND } from '../lib/labels';
import type { Service, Unit, Value, YearMap } from '../lib/types';
import NotFound from './NotFound';
import { RightBadge, UnitEmblem } from '../components/Emblem';
import { MediaImg } from '../components/Media';
import { SourceRef, SourcesOf } from '../components/SourceRef';
import TeamList from '../components/Team';
import { Breadcrumbs, EditorialTag, Info, Layered, NextSteps, RouteProgress, Term, useDepth } from '../components/Depth';
import { big, isSelection, pct0 } from '../lib/hebrew';
import YearBars from '../viz/YearBars';

interface Row {
  label: string;
  unit: string;
  values: YearMap<Value>;
}

/** כל הסדרות של שירות: המדדים המרכזיים ואחריהם הנתונים הנוספים */
const rowsOf = (s: Service): Row[] => [
  ...METRIC_KEYS.filter((k) => s.metrics[k]).map((k) => ({ label: s.counts[k] ?? '', unit: '', values: s.metrics[k]! })),
  ...s.facts.map((f) => ({ label: f.label, unit: f.unit, values: f.values })),
];

function ServiceCard({ s, color }: { s: Service; color: string }) {
  const { activity } = useAtlas();
  const rows = rowsOf(s);
  const ys = [...new Set(rows.flatMap((r) => Object.keys(r.values)))].sort();
  const trend = METRIC_KEYS.map((k) => s.metrics[k]).find((m) => m && Object.keys(m).length >= 3);
  const trendLabel = METRIC_KEYS.filter((k) => s.metrics[k] === trend).map((k) => s.counts[k])[0] ?? s.name;
  const partial = rows.some((r) => Object.values(r.values).some((v) => v.partial));
  return (
    <article className="service anchor" id={'svc-' + s.id.split(':')[1]}>
      <div className="service-head">
        <div>
          <h3>{s.name}</h3>
          <p className="small" style={{ margin: '4px 0 0' }}>{s.text}</p>
        </div>
        <div className="chips">
          <Link className="chip" to={'/activity?a=' + s.activity}>
            {activity.get(s.activity)?.name}
          </Link>
          {s.change != null && s.span && (
            <span className={'tag ' + (s.change >= 0 ? 'info' : 'warn')}>
              {fmtSigned(s.change)} מ-{s.span[0]} ל-{s.span[1]}
            </span>
          )}
        </div>
      </div>
      <div className="service-body">
        {rows.length > 0 ? (
          <>
            {trend && <YearBars values={trend} color={color} label={trendLabel} />}
            <div className="table-wrap" tabIndex={0} role="region" aria-label="טבלת נתונים">
              <table>
                <thead>
                  <tr>
                    <th>מה נספר</th>
                    {ys.map((y) => (
                      <th key={y} className="n">
                        {y}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td>{r.label}</td>
                      {ys.map((y) => {
                        const v = r.values[y];
                        return (
                          <td key={y} className="n" title={v?.quote ? `בלשון המקור: ${v.quote}` : v?.image ? 'המספר נקרא מתוך תרשים או תמונה במסמך' : undefined}>
                            {v ? (
                              <>
                                {showValue(v, r.unit)}
                                {v.partial && <span className="sub">שנה חלקית</span>}
                              </>
                            ) : (
                              <span className="muted">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  {Object.keys(s.cr).length > 0 && (
                    <tr>
                      <td>
                        <Term t="שיעור סגירה">שיעור סגירה</Term>
                        <span className="sub">הסתיימו חלקי התקבלו, חישוב של האטלס</span>
                      </td>
                      {ys.map((y) => (
                        <td key={y} className="n">
                          {s.cr[y] != null ? fmtPct(s.cr[y]) : '—'}
                        </td>
                      ))}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {(s.caveat || partial) && (
              <p className="small caveat">
                <Icon name="info" /> {s.caveat} {partial && !s.caveat && 'שנה חלקית: השנה עוד לא הסתיימה כשהנתונים נאספו.'}
              </p>
            )}
            <SourcesOf values={rows.flatMap((r) => Object.values(r.values))} />
          </>
        ) : (
          <>
            <Empty>לא נמצא מספר שפורסם לציבור על השירות הזה. זה לא אפס.</Empty>
            {s.src && <SourceRef k={s.src} label="תיאור השירות לפי:" />}
          </>
        )}
      </div>
    </article>
  );
}

export default function UnitProfile() {
  const { id = '' } = useParams();
  const idx = useAtlas();
  const loc = useLocation();
  const u = idx.unit.get(id);
  const [depth, setDepth] = useDepth();
  useDocTitle(u?.short ?? 'יחידה');

  // קישור עמוק לשירות או לפרק (למשל #svc-3) פותח את הרמה שבה הוא נמצא
  useEffect(() => {
    if (!loc.hash) return;
    const k = loc.hash.slice(1);
    const need = /^(svc-|services|links|numbers|changes|team)/.test(k) ? 2 : /^(about|budget|sources)/.test(k) ? 3 : 1;
    if (need > depth) {
      setDepth(need as 2 | 3);
      return;
    }
    const el = document.getElementById(k);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }, [loc.hash, id, depth]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!u) return <NotFound what="יחידה" />;

  const g = idx.group.get(u.group)!;
  const journeys = idx.journeysByUnit.get(u.id) ?? [];
  const related = relatedUnits(u, idx);
  const team = idx.teamByUnit.get(u.id) ?? [];
  const deputies = team.filter((m) => m.level === 'deputy');
  const districts = team.filter((m) => m.level === 'district');
  const links = idx.atlas.links.filter((l) => l.a === u.id || l.b === u.id);
  const years = [...new Set(u.services.flatMap((s) => rowsOf(s).flatMap((r) => Object.keys(r.values))))].sort();
  const budgetYears = u.budget ? Object.keys(u.budget.amount).sort() : [];
  const budgetLast = budgetYears[budgetYears.length - 1];
  const sorted = [...u.services].sort((a, b) => Number(b.hasData) - Number(a.hasData));
  const anchor = (k: string) => ({ id: k, className: 'section anchor' });

  const exportUnit = () => {
    const rows: (string | number | null)[][] = [['שירות', 'מה נספר', 'שנה', 'ערך', 'יחידת מידה', 'שנה חלקית', 'מקור', 'עמוד', 'קישור']];
    for (const s of u.services)
      for (const r of rowsOf(s))
        for (const [y, v] of Object.entries(r.values)) {
          const src = idx.source.get(v.src)!;
          rows.push([s.name, r.label, y, v.v, r.unit, v.partial ? 'כן' : '', src.title, v.page ?? '', src.url]);
        }
    downloadCSV(rows, `justice-atlas-${u.id}`);
  };

  return (
    <>
      <section className="profile-hero" style={{ ['--group' as string]: g.color }}>
        <div className="wrap">
          <Breadcrumbs items={[{ label: 'מבנה', to: '/#family-structure' }, { label: 'יחידות', to: '/units' }, { label: g.name, to: '/units?group=' + g.id }, { label: u.short }]} />
          <RouteProgress />
          <div className="unit-top">
            <div className="unit-understand">
              <div className="row gap-s" style={{ alignItems: 'center', gap: 14 }}>
                <UnitEmblem unit={u} size={64} />
                <h1>{u.name}</h1>
              </div>
              <p className="unit-plain">
                {u.summaryPlain}
                <EditorialTag title="משפט בשפה פשוטה שנכתב לאטלס לפי תפקיד היחידה בחוק ובפרסומים פומביים." />
              </p>
              {u.keyTopics.length > 0 && (
                <div className="chips key-topics" aria-label="נושאים מרכזיים">
                  {u.keyTopics.map((t) => (
                    <TopicChip key={t} id={t} />
                  ))}
                </div>
              )}
              <UnitIdentity unit={u} />
            </div>
            <div className="unit-side">
              <Highlight u={u} />
              <div className="chips" style={{ gap: 8 }}>
                {u.links[0] && (
                  <a href={u.links[0].url} target="_blank" rel="noreferrer" className="btn small primary">
                    {u.links[0].label} <span className="sr-only">(נפתח בחלון חדש)</span>
                  </a>
                )}
                <ShareButton />
                {u.facts > 0 && (
                  <button type="button" className="btn small" onClick={exportUnit}>
                    <Icon name="download" />
                    הנתונים (CSV)
                  </button>
                )}
              </div>
            </div>
          </div>
          {idx.atlas.story.org.children.some((n) => n.independent && n.unit === u.id) && (
            <p className="small" style={{ marginTop: 12 }}>
              <b>יחידה עצמאית באחריות שר המשפטים.</b> היא פועלת לצד המשרד ואינה כפופה למנהל הכללי. <Link to="/rights#map">למפת המשרד</Link>
            </p>
          )}
          {u.gap && (
            <div className="empty" style={{ marginTop: 14 }}>
              <b>לא נמצאו מספרים פומביים.</b> {u.gap} זה לא אומר שהיחידה לא פועלת.
            </div>
          )}
        </div>
      </section>

      <div className="wrap unit-layers">
        <Layered
          label2="להעמיק: שירותים, נתונים וקשרים"
          label3="לחקור: החוק, התקציב והמקורות"
          level2={
            <>
              {deputies.length + districts.length > 0 && (
                <section className="section anchor" id="team">
                  <SectionHead title="בעלי תפקידים בכירים" sub="לפי האתר הממשלתי והודעות המינוי" />
                  {deputies.length > 0 && districts.length > 0 && <h3>המשנים</h3>}
                  {deputies.length > 0 && <TeamList people={deputies} />}
                  {districts.length > 0 && (
                    <>
                      <h3 style={{ marginTop: 20 }}>פרקליטי המחוז</h3>
                      <TeamList people={districts} />
                    </>
                  )}
                </section>
              )}
              {u.facts > 0 && (
                <section {...anchor('numbers')}>
                  <SectionHead title="במספרים" sub="מה פורסם לציבור על היחידה" />
                  <div className="grid unit-stats">
                    <Stat value={u.services.filter((s) => s.hasData).length} label="תחומים עם נתונים" meta={`מתוך ${u.services.length} שמתוארים בפרסומים`} accent={false} />
                    <Stat value={u.facts} label="מספרים שנאספו" meta={years.length > 1 ? `לשנים ${years[0]} עד ${years[years.length - 1]}` : `לשנת ${years[0]}`} accent={false} />
                    {u.budget && budgetLast && <Stat value={fmt(u.budget.amount[budgetLast])} label="תקציב נטו (מ׳ ₪)" meta={`תכנית ${u.budget.code} · ${budgetLast}`} accent={false} />}
                    <Stat value={u.sources.length} label="מקורות" meta="הרשימה המלאה בסוף הדף" accent={false} />
                  </div>
                </section>
              )}
              <section {...anchor('services')}>
                <SectionHead title="מה היחידה עושה, ומה ידוע על ההיקף" sub="ליד כל מספר מופיע הפרסום שממנו הוא נלקח. ריחוף מעל מספר מציג את לשון המקור." />
                {sorted.length ? (
                  <div style={{ display: 'grid', gap: 14 }}>
                    {sorted.map((s) => (
                      <ServiceCard key={s.id} s={s} color={g.color} />
                    ))}
                  </div>
                ) : (
                  <Empty>לא נמצא פירוט שירותים בפרסומים הפומביים.</Empty>
                )}
              </section>
              {u.changes.length > 0 && (
                <section {...anchor('changes')}>
                  <SectionHead title="מה השתנה לאחרונה" sub="חוקים, רפורמות ושירותים חדשים שפורסמו" />
                  <ol className="timeline">
                    {u.changes.map((c, i) => (
                      <li key={i}>
                        <b className="num">{c.when}</b>
                        <div>{c.text}</div>
                        <SourceRef k={c.src} />
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              {u.populations.length > 0 && (
                <section className="section anchor" id="populations">
                  <SectionHead title="למי היחידה נותנת מענה" sub="אוכלוסיות שהיחידה משרתת, לפי המיפוי העריכתי של האטלס" />
                  <div className="chips">
                    {u.populations.map((p) => (
                      <PopulationChip key={p} id={p} />
                    ))}
                  </div>
                </section>
              )}
        <section {...anchor('links')}>
          <SectionHead title="קשרים" sub="יחידות קשורות, מסעות חיים וקשרי עבודה" />
          <div className="grid g3">
            <div className="card">
              <h3 className="h4">יחידות קשורות</h3>
              <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                {related.map((r) => (
                  <div key={r.unit.id}>
                    <UnitChip id={r.unit.id} />
                    <div className="tiny muted" style={{ marginTop: 2 }}>
                      {r.why.slice(0, 3).join(' · ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <h3 className="h4">מסעות חיים</h3>
              {journeys.length ? (
                <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
                  {journeys.map((j) => (
                    <div key={j.id}>
                      <Link to={'/journey/' + j.id} style={{ fontWeight: 700 }}>
                        {j.name}
                      </Link>
                      <div className="tiny muted">
                        {j.steps
                          .filter((s) => s.units.includes(u.id))
                          .map((s) => s.title)
                          .join(' · ')}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="small muted">היחידה לא משויכת לאף מסע חיים במיפוי הנוכחי.</p>
              )}
            </div>
            <div className="card">
              <h3 className="h4">קשרי עבודה</h3>
              {links.length ? (
                <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
                  {links.map((l, i) => (
                    <div key={i}>
                      <UnitChip id={l.a === u.id ? l.b : l.a} />
                      <div className="tiny" style={{ marginTop: 2 }}>
                        {l.label}
                      </div>
                      <div className="tiny muted">מקור: {l.source}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="small muted">לא מופו קשרי עבודה ישירים.</p>
              )}
            </div>
          </div>
        </section>
            </>
          }
          level3={
            <>
              <section {...anchor('about')}>
                <SectionHead title="התפקיד והבסיס בחוק" />
                <div className="grid g2">
                  <div className="card pad-l">
                    <p style={{ margin: 0 }}>
                      {u.mission} <EditorialTag title="תיאור שנכתב לאטלס לפי הפרסומים ברשימת המקורות." />
                    </p>
                    {u.law && (
                      <p className="small" style={{ marginBottom: 0 }}>
                        <b>הבסיס בחוק:</b> {u.law}
                      </p>
                    )}
                    {u.links.length > 0 && (
                      <>
                        <h3 className="h4" style={{ marginTop: 16 }}>קישורים רשמיים</h3>
                        <ul className="small" style={{ paddingInlineStart: 18, margin: '8px 0 0' }}>
                          {u.links.map((l) => (
                            <li key={l.url}>
                              <a href={l.url} target="_blank" rel="noreferrer">
                                {l.label}
                                <span className="sr-only"> (נפתח בחלון חדש)</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                  <div className="card">
                    <h3 className="h4">ערכים</h3>
                    <div className="chips" style={{ marginTop: 8 }}>
                      {u.values.map((v) => (
                        <ValueChip key={v} id={v} />
                      ))}
                    </div>
                    <p className="tiny muted" style={{ marginTop: 8, marginBottom: 0 }}>
                      נושאים, אוכלוסיות וערכים הם מיפוי עריכתי של האטלס, ולא חלק מפרסום רשמי.
                    </p>
                  </div>
                </div>
              </section>
              <section {...anchor('budget')}>
                <SectionHead title="תקציב" />
                <div className="card">
                  {u.budget ? (
                    <>
                      <p className="small" style={{ marginTop: 0 }}>
                        תכנית <b>{u.budget.name}</b> <span className="num muted">({u.budget.code})</span>, תקציב נטו מקורי במיליוני ₪.
                      </p>
                      <YearBars values={Object.fromEntries(Object.entries(u.budget.amount).map(([y, v]) => [y, { v, src: u.budget!.src }]))} color={g.color} label={`תקציב ${u.budget.name}`} unit="מיליון ₪" />
                      {u.budget.shared && (
                        <p className="small muted">
                          הסכום משותף לכמה יחידות: {idx.atlas.units.filter((x) => x.budget?.code === u.budget!.code).map((x) => x.short).join(', ')}.
                        </p>
                      )}
                      <SourceRef k={u.budget.src} />
                    </>
                  ) : (
                    <p className="small muted" style={{ margin: 0 }}>בספר התקציב אין ליחידה תכנית נפרדת. היא מתוקצבת בתוך תכנית רחבה יותר של המשרד.</p>
                  )}
                </div>
              </section>
              <section {...anchor('sources')}>
                <SectionHead title="המקורות של הדף" sub="כל הפרסומים שמהם נלקחו המספרים והתיאורים" />
                {u.sources.length ? (
                  <div className="table-wrap" tabIndex={0} role="region" aria-label="טבלת נתונים">
                    <table>
                      <thead>
                        <tr>
                          <th>פרסום</th>
                          <th>מי פרסם</th>
                          <th>סוג</th>
                          <th className="n">שנה</th>
                        </tr>
                      </thead>
                      <tbody>
                        {u.sources.map((k) => {
                          const s = idx.source.get(k)!;
                          return (
                            <tr key={k}>
                              <td>
                                <a href={s.url} target="_blank" rel="noreferrer">
                                  {s.title}
                                  <span className="sr-only"> (נפתח בחלון חדש)</span>
                                </a>
                              </td>
                              <td className="small">{s.publisher}</td>
                              <td className="small">{SOURCE_KIND[s.kind]}</td>
                              <td className="n">{s.year ?? ''}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty>לא נמצאו פרסומים שאפשר להישען עליהם.</Empty>
                )}
                <SourceNote source="איסוף של האטלס מפרסומים פומביים" period={new Date(idx.atlas.meta.collectedAt).toLocaleDateString('he-IL')} note="מצאתם טעות? הדרך לדווח מופיעה בעמוד הנתונים והמקורות." />
              </section>
            </>
          }
        />
        <NextSteps path="/units" />
      </div>
    </>
  );
}

function UnitIdentity({ unit }: { unit: Unit }) {
  const idx = useAtlas();
  const m = idx.managerByUnit.get(unit.id);
  return (
    <div className="unit-identity">
      {unit.story?.rights.map((r) => (
        <Link key={r} to={`/rights?r=${r}`} className="chip-right">
          <RightBadge id={r} size={22} /> {idx.right.get(r)?.name}
        </Link>
      ))}
      {m && !m.hidden && m.name && (
        <Link to={'/person/' + m.n} className="unit-manager">
          {m.portrait && <MediaImg path={m.portrait} alt={`דיוקן מצויר של ${m.name}`} />}
          <div>
            <b>{m.name}</b>
            <span className="tiny muted">{m.role}{m.since ? ` · ${isSelection(m) ? 'מועד הבחירה:' : 'מאז'} ${m.since}` : ''}</span>
            {m.former && <span className="tag warn">פרש לאחרונה</span>}
          </div>
        </Link>
      )}
      {m?.hidden && <span className="tag warn">לא נמצא פרסום שמאמת מי עומד בראש היחידה</span>}
    </div>
  );
}

/** המספר המעניין של היחידה, לפי כלל שקוף */
function Highlight({ u }: { u: Unit }) {
  const h = u.highlight;
  if (!h) return null;
  const exact = showValue({ v: h.value, src: h.src }, h.unit);
  return (
    <div className="unit-highlight">
      <div className="uh-kick">
        מספר אחד מעניין
        <Info label="איך נבחר המספר">
          {h.ruleText}. המספר המדויק: {exact}.
        </Info>
      </div>
      <div className="uh-value" title={`המספר המדויק: ${exact}`}>
        {h.unit === '%' ? pct0(h.value) : big(h.value)}
        {h.unit && h.unit !== '%' && <small> {h.unit}</small>}
      </div>
      <div className="uh-label">
        {h.label}, {h.year}
      </div>
      <SourceRef k={h.src} />
    </div>
  );
}
