import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LensHead } from '../components/Depth';
import { SectionHead, SourceNote } from '../components/ui';
import { useAtlas } from '../lib/data';
import { downloadCSV } from '../lib/exporting';
import { useDocTitle } from '../lib/hooks';
import { METRIC_KEYS, METRIC_LABEL, SOURCE_KIND } from '../lib/labels';
import { norm } from '../lib/search';

const ISSUES = 'https://github.com/ArielNevo/justice-atlas-public/issues/new';

const PRINCIPLES = [
  'רק מידע שכל אדם יכול לפתוח: דוחות שפורסמו, מאגרים פתוחים, ספר התקציב, חוקים ודפים רשמיים. אין באתר נתונים פנימיים של היחידות.',
  'לכל מספר יש מקור ושנה. ליד נתון מדוח מופיע גם מספר העמוד, וריחוף מעל המספר מציג את לשון המקור.',
  'מה שלא נמצא מסומן "לא נמצא", ולא אפס. ייתכן שהנתון קיים ולא פורסם, או שפורסם במקום שלא הגענו אליו.',
  'לא מחברים מספרים שאינם ברי השוואה. כל יחידה סופרת משהו אחר: תיק, בקשה, רישום או החלטה.',
  'האטלס מתאר, ולא מסביר סיבות. עלייה או ירידה יכולות לנבוע גם משינוי בחוק, בהגדרה או באופן הרישום.',
  'נושאים, אוכלוסיות, ערכים, מסעות חיים ותיאורים קצרים הם ניסוח ומיפוי של האטלס, ולא פרסום רשמי.',
];

const DEFINITIONS: [string, string][] = [
  ['התקבלו או נפתחו', 'כמה תיקים, בקשות, תלונות או רישומים נפתחו בשנה. ליד כל שירות כתוב מה בדיוק נספר.'],
  ['הסתיימו', 'כמה מהם הסתיימו או הוכרעו באותה שנה, גם אם נפתחו בשנים קודמות.'],
  ['היקף מצטבר', 'כמה רשומים או פתוחים במועד הספירה, למשל מאגרים רשומים. זה לא מספר שנתי.'],
  ['שיעור סגירה', 'הסתיימו חלקי התקבלו, באחוזים. מעל 100% הסתיימו יותר תיקים משנפתחו. האטלס מחשב אותו רק כששני המספרים מאותו פרסום ומאותה שנה.'],
  ['שינוי משנה לשנה', 'ההפרש באחוזים בין שתי השנים המלאות האחרונות. האטלס מחשב אותו מתוך שני המספרים שפורסמו.'],
  ['שנה חלקית', 'השנה עוד לא הסתיימה כשהנתונים נאספו, או שהמאגר כולל רק חלק ממנה. אין להשוות אותה לשנה מלאה.'],
  ['תקציב נטו מקורי', 'הסכום שאושר לתכנית בתחילת השנה, במיליוני ₪, לפני שינויים במהלך השנה.'],
  ['ספירה ממאגר פתוח', 'האטלס ספר את הרשומות במאגר לפי התאריך שלהן. ספירה כזו יכולה להיות שונה מעט מהמספר שבדוח השנתי.'],
];

export default function Data() {
  useDocTitle('נתונים ומקורות');
  const idx = useAtlas();
  const { atlas } = idx;
  const loc = useLocation();
  const [q, setQ] = useState('');
  useEffect(() => {
    if (loc.hash) setTimeout(() => document.getElementById(decodeURIComponent(loc.hash.slice(1)))?.scrollIntoView({ behavior: 'smooth' }), 60);
  }, [loc.hash]);

  const unitsOf = useMemo(() => {
    const m = new Map<string, string[]>();
    atlas.units.forEach((u) => u.sources.forEach((k) => m.set(k, [...(m.get(k) ?? []), u.id])));
    return m;
  }, [atlas]);
  const kinds = useMemo(() => Object.keys(SOURCE_KIND).map((k) => ({ k, n: atlas.sources.filter((s) => s.kind === k).length })).filter((x) => x.n), [atlas]);
  const nq = norm(q.trim());
  const shown = atlas.sources
    .filter((s) => !nq || norm(`${s.title} ${s.publisher} ${(unitsOf.get(s.key) ?? []).map((u) => idx.unit.get(u)!.short).join(' ')}`).includes(nq))
    .sort((a, b) => (unitsOf.get(b.key)?.length ?? 0) - (unitsOf.get(a.key)?.length ?? 0));
  const gaps = atlas.units.filter((u) => u.gap);

  const factsCsv = () => {
    const rows: (string | number)[][] = [['יחידה', 'שירות', 'מה נספר', 'סוג', 'שנה', 'ערך', 'יחידת מידה', 'שנה חלקית', 'לשון המקור', 'מקור', 'עמוד', 'קישור']];
    for (const u of atlas.units)
      for (const s of u.services) {
        const all = [...METRIC_KEYS.filter((k) => s.metrics[k]).map((k) => ({ label: s.counts[k] ?? '', kind: METRIC_LABEL[k], unit: '', values: s.metrics[k]! })), ...s.facts.map((f) => ({ label: f.label, kind: 'נתון נוסף', unit: f.unit, values: f.values }))];
        for (const r of all)
          for (const [y, v] of Object.entries(r.values)) {
            const src = idx.source.get(v.src)!;
            rows.push([u.name, s.name, r.label, r.kind, y, v.v, r.unit, v.partial ? 'כן' : '', v.quote ?? '', src.title, v.page ?? '', src.url]);
          }
      }
    return rows;
  };
  const unitsCsv = () => [
    ['יחידה', 'שם קצר', 'קבוצה', 'מה היא עושה', 'שירותים', 'נתונים פומביים', 'תכנית תקציב', 'קישור רשמי'],
    ...atlas.units.map((u) => [u.name, u.short, idx.group.get(u.group)!.name, u.summaryPlain, u.services.length, u.facts, u.budget?.code ?? '', u.links[0]?.url ?? '']),
  ];
  const sourcesCsv = () => [['פרסום', 'מי פרסם', 'סוג', 'שנה', 'יחידות', 'קישור'], ...atlas.sources.map((s) => [s.title, s.publisher, SOURCE_KIND[s.kind], s.year ?? '', (unitsOf.get(s.key) ?? []).map((u) => idx.unit.get(u)!.short).join(', '), s.url])];
  const collected = new Date(atlas.meta.collectedAt).toLocaleDateString('he-IL');

  return (
    <div className="wrap page">
      <LensHead path="/data" lede="האטלס אוסף למקום אחד מידע שכבר פורסם. כאן מפורטים המקורות, השיטה, מה חסר, ואיך מורידים הכול." />

      <div className="grid auto">
        {kinds.map(({ k, n }) => (
          <div key={k} className="card">
            <div className="kicker">{SOURCE_KIND[k]}</div>
            <p className="stat-value" style={{ margin: '6px 0 0' }}>{n}</p>
            <p className="small muted" style={{ margin: 0 }}>מקורות מהסוג הזה</p>
          </div>
        ))}
      </div>

      <section className="section">
        <SectionHead title="עקרונות" />
        <div className="card">
          <ol style={{ margin: 0, paddingInlineStart: 22, display: 'grid', gap: 6 }}>
            {PRINCIPLES.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section">
        <SectionHead title="מה פירוש המדדים" />
        <div className="table-wrap" tabIndex={0} role="region" aria-label="פירוש המדדים">
          <table>
            <tbody>
              {DEFINITIONS.map(([k, v]) => (
                <tr key={k}>
                  <th scope="row" style={{ position: 'static', width: 230, whiteSpace: 'normal' }}>{k}</th>
                  <td>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section anchor" id="sources">
        <SectionHead title="כל המקורות" sub={`${atlas.sources.length} פרסומים, מהנפוץ ביותר באתר אל הפחות נפוץ. כל שורה נפתחת במקור עצמו.`}>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש מקור או יחידה" aria-label="חיפוש מקור" />
        </SectionHead>
        <div className="table-wrap" style={{ maxHeight: 560 }} tabIndex={0} role="region" aria-label="טבלת המקורות">
          <table>
            <thead>
              <tr>
                <th>פרסום</th>
                <th>מי פרסם</th>
                <th>סוג</th>
                <th className="n">שנה</th>
                <th>יחידות</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.key}>
                  <td>
                    <a href={s.url} target="_blank" rel="noreferrer">
                      {s.title}
                      <span className="sr-only"> (נפתח בחלון חדש)</span>
                    </a>
                  </td>
                  <td className="small">{s.publisher}</td>
                  <td className="small">{SOURCE_KIND[s.kind]}</td>
                  <td className="n">{s.year ?? ''}</td>
                  <td className="small">
                    {(unitsOf.get(s.key) ?? []).slice(0, 4).map((id, i) => (
                      <span key={id}>
                        {i > 0 && ', '}
                        <Link to={'/unit/' + id}>{idx.unit.get(id)!.short}</Link>
                      </span>
                    ))}
                    {(unitsOf.get(s.key)?.length ?? 0) > 4 && ` ועוד ${unitsOf.get(s.key)!.length - 4}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!shown.length && <div className="empty">לא נמצא מקור שמתאים לחיפוש.</div>}
      </section>

      {gaps.length > 0 && (
        <section className="section anchor" id="gaps">
          <SectionHead title="מה לא נמצא" sub="יחידות שלא מצאנו עליהן אף מספר שפורסם לציבור. הדף שלהן מציג תיאור, תפקיד וקישורים." />
          <div className="chips">
            {gaps.map((u) => (
              <Link key={u.id} to={'/unit/' + u.id} className="chip">
                {u.short}
              </Link>
            ))}
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>
            אין כאן גם נתונים על תקנים, משרות פנויות ומשימות פנימיות. הם אינם חלק מהאתר הזה.
          </p>
        </section>
      )}

      <section className="section anchor" id="download">
        <SectionHead title="הורדת הנתונים" sub="קבצים שנפתחים באקסל. כל שורה כוללת קישור למקור." />
        <div className="download-grid">
          <button type="button" className="card download-card" onClick={() => downloadCSV(factsCsv(), 'justice-atlas-public-facts')}>
            <b>כל המספרים</b>
            <span className="small muted">{atlas.totals.facts} שורות: יחידה, שירות, שנה, ערך, לשון המקור וקישור</span>
          </button>
          <button type="button" className="card download-card" onClick={() => downloadCSV(unitsCsv(), 'justice-atlas-public-units')}>
            <b>יחידות</b>
            <span className="small muted">{atlas.units.length} שורות: מה כל יחידה עושה, ובאיזו קבוצה היא</span>
          </button>
          <button type="button" className="card download-card" onClick={() => downloadCSV(sourcesCsv(), 'justice-atlas-public-sources')}>
            <b>מקורות</b>
            <span className="small muted">{atlas.sources.length} פרסומים, עם קישור לכל אחד</span>
          </button>
          <a className="card download-card" href={`${import.meta.env.BASE_URL}data/atlas.json`} download="justice-atlas-public.json">
            <b>הקובץ המלא (JSON)</b>
            <span className="small muted">למפתחים ולחוקרים: כל מה שהאתר מציג, בקובץ אחד</span>
          </a>
        </div>
        <div className="card cite">
          <b>איך לצטט</b>
          <p>
            Justice Atlas: משרד המשפטים בנתונים פומביים. ד״ר אריאל נבו, {atlas.meta.collectedAt.slice(0, 4)}. הנתונים נאספו ב-{collected}.
          </p>
          <p className="small muted">כשמצטטים מספר, כדאי לצטט את המקור עצמו. הקישור אליו מופיע בכל שורה.</p>
        </div>
      </section>

      <section className="section anchor" id="contact">
        <SectionHead title="טעות, עדכון או בקשת הסרה" sub="האתר אינו אתר רשמי של משרד המשפטים. הוא נבנה כפיילוט, וייתכנו בו טעויות." />
        <div className="card">
          <p style={{ marginTop: 0 }}>
            מצאתם מספר שגוי, תפקיד שהתחלף או קישור שבור? מי שמופיע באתר יכול לבקש תיקון או הסרה של שמו או של הציור שלו. הפנייה נשלחת דרך עמוד הפרויקט ב-GitHub, והיא גלויה לכולם. נדרש חשבון GitHub.
          </p>
          <a className="btn primary" href={ISSUES} target="_blank" rel="noreferrer">
            לשליחת פנייה<span className="sr-only"> (נפתח בחלון חדש)</span>
          </a>
        </div>
      </section>

      <section className="section anchor" id="glossary">
        <SectionHead title="מילון מונחים" sub="המונחים שחוזרים באטלס, במילים פשוטות." />
        <div className="grid auto">
          {atlas.editorial.glossary.map((g) => (
            <div key={g.term} className="card" style={{ padding: 14 }} id={'term-' + g.term}>
              <b>{g.term}</b>
              {g.plain && g.plain !== g.term && <span className="small muted"> · בפשטות: {g.plain}</span>}
              <div className="small muted">{g.definition}</div>
            </div>
          ))}
        </div>
        <SourceNote source="איסוף ועריכה של האטלס" period={collected} />
      </section>
    </div>
  );
}
