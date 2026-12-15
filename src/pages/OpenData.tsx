import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { LensHead, NextSteps } from '../components/Depth';
import { SectionHead, SourceNote, Stat, UnitChip } from '../components/ui';
import { useAtlas } from '../lib/data';
import { big } from '../lib/hebrew';
import { useDocTitle } from '../lib/hooks';
import { norm } from '../lib/search';

/** המאגרים הפתוחים של המשרד באתר הנתונים הממשלתי: מה יש בהם, של איזו יחידה, ומתי עודכנו. */
export default function OpenData() {
  useDocTitle('נתונים פתוחים');
  const idx = useAtlas();
  const { atlas } = idx;
  const loc = useLocation();
  const [q, setQ] = useState('');
  useEffect(() => {
    if (loc.hash) setTimeout(() => document.getElementById(loc.hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  }, [loc.hash]);
  const nq = norm(q.trim());
  const shown = atlas.datasets.filter((d) => !nq || norm(`${d.title} ${d.about} ${d.units.map((u) => idx.unit.get(u)?.name).join(' ')}`).includes(nq));
  const records = atlas.datasets.reduce((s, d) => s + (d.records ?? 0), 0);
  const month = atlas.meta.collectedAt.slice(0, 7);
  return (
    <div className="wrap page">
      <LensHead path="/open-data" lede="המשרד מפרסם מאגרים שכל אחד יכול לפתוח, לסנן ולהוריד: חברות, עמותות, פטנטים, החלטות של בתי דין ועוד. מהם נספרו רבים מהמספרים באטלס." />
      <div className="grid g3">
        <Stat value={atlas.datasets.length} label="מאגרים פתוחים" meta="באתר data.gov.il" />
        <Stat value={big(records)} label="רשומות במאגרים" meta="סכום השורות בכל הקבצים" />
        <Stat value={atlas.datasets.filter((d) => d.updated.startsWith(month)).length} label="עודכנו בחודש האיסוף" meta={`נבדק ב-${new Date(atlas.meta.collectedAt).toLocaleDateString('he-IL')}`} />
      </div>
      <section className="section">
        <SectionHead title="המאגרים" sub="כל כרטיס מוביל לעמוד המאגר באתר הנתונים הממשלתי.">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש מאגר או יחידה" aria-label="חיפוש מאגר" />
        </SectionHead>
        <div className="grid auto">
          {shown.map((d) => (
            <article key={d.id} id={d.id} className="card anchor" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h3 style={{ fontSize: '1.05rem' }}>{d.title}</h3>
              <p className="small" style={{ margin: 0 }}>{d.about}</p>
              <div className="chips">
                {d.units.map((u) => (
                  <UnitChip key={u} id={u} />
                ))}
              </div>
              <p className="tiny muted" style={{ margin: 'auto 0 0' }}>
                {d.records ? `${big(d.records)} רשומות · ` : ''}עודכן ב-{new Date(d.updated).toLocaleDateString('he-IL')}
              </p>
              <a href={d.url} target="_blank" rel="noreferrer" className="btn small" style={{ alignSelf: 'start' }}>
                למאגר עצמו <span className="sr-only">: {d.title} (נפתח בחלון חדש)</span>
              </a>
            </article>
          ))}
        </div>
        {!shown.length && <div className="empty">לא נמצא מאגר שמתאים לחיפוש. נסו מילה אחרת.</div>}
        <SourceNote source="אתר הנתונים הממשלתי, data.gov.il" note="באטלס נשמרו רק ספירות לפי שנה. שום רשומה אישית לא הועתקה מהמאגרים." />
      </section>
      <NextSteps path="/open-data" />
    </div>
  );
}
