// התובנות שבדף הבית: נבנות מהנתונים לפי כללים קבועים. כל תובנה מציגה מספר אחד ומקור אחד.
import * as E from '../data/taxonomy/editorial.mjs';
import { big, bi, pct0 } from './hebrew.mjs';

const fmt = (n) => (n == null ? '' : Number(n).toLocaleString('he-IL', { maximumFractionDigits: 1 }));
/** סף שמונע כותרות על שינוי מקרי במספרים קטנים. */
const MIN_VOLUME = 500;

export function buildInsights(a) {
  const { last, prev } = a.years;
  const unit = new Map(a.units.map((u) => [u.id, u]));
  const services = a.units.flatMap((u) => u.services);
  const out = [];
  const ins = (o) => out.push({ detail: [], detailLead: null, caveat: null, services: [], units: [], ...o, audience: ['gov', 'employee', 'citizen', 'research'] });
  // המדד שנספר לשירות: פתיחה, ואם אין, סגירה. רק שנים מלאות.
  const at = (s, y) => ['opened', 'closed'].map((k) => [k, s.metrics[k]?.[y]]).find(([, v]) => v && !v.partial);

  const biggest = services.filter((s) => at(s, last)).map((s) => ({ s, k: at(s, last)[0], v: at(s, last)[1].v })).sort((x, y) => y.v - x.v);
  if (biggest[0]) {
    const { s, k, v } = biggest[0];
    ins({
      id: 'biggest', kicker: 'ההיקף הגדול ביותר', title: `${s.name}: ${big(v)} ב-${last}`,
      text: `${s.counts[k]}, ${bi(unit.get(s.unit).short)}.`,
      detail: biggest.slice(1, 4).map((x) => ({ label: x.s.name, unit: x.s.unit, value: fmt(x.v) })), detailLead: 'אחריו:',
      figure: { value: v, shown: big(v), exact: fmt(v) },
      caveat: 'כל יחידה סופרת פעולה אחרת, ולכן אין לחבר את המספרים. ההשוואה היא רק בין שירותים שיש להם נתון פומבי.',
      link: `/unit/${s.unit}`, services: biggest.slice(0, 6).map((x) => x.s.id),
    });
  }

  const changers = services.map((s) => ({ s, q: at(s, last) })).filter((x) => x.q).map(({ s, q: [k, b] }) => ({ s, k, b, p: s.metrics[k][prev] }))
    .filter((x) => x.p && !x.p.partial && x.p.src === x.b.src && x.p.v >= MIN_VOLUME && !/בקירוב|בערך/.test(x.s.counts[x.k])).map((x) => ({ ...x, c: ((x.b.v - x.p.v) / x.p.v) * 100 })).sort((x, y) => y.c - x.c);
  const move = (x) => `${x.s.counts[x.k]}, ${bi(unit.get(x.s.unit).short)}: מ-${fmt(x.p.v)} ב-${prev} ל-${fmt(x.b.v)} ב-${last}.`;
  const up = changers[0], down = changers.at(-1);
  if (up?.c > 0) ins({
    id: 'growth', kicker: 'העלייה החדה ביותר', title: `${up.s.name}: עלייה של ${pct0(up.c)}`, text: move(up),
    detail: changers.slice(1, 3).filter((x) => x.c > 0).map((x) => ({ label: x.s.name, unit: x.s.unit, value: `+${fmt(x.c)}%` })), detailLead: 'עלו גם:',
    figure: { value: up.c, shown: pct0(up.c), exact: `${fmt(up.c)}%` },
    caveat: 'השוואה בין שתי שנים בלבד. שינוי חד יכול לנבוע גם משינוי בדרך הספירה.', link: '/time', services: changers.slice(0, 5).map((x) => x.s.id),
  });
  if (down && down.c < 0) ins({
    id: 'decline', kicker: 'הירידה החדה ביותר', title: `${down.s.name}: ירידה של ${pct0(Math.abs(down.c))}`, text: move(down),
    figure: { value: Math.abs(down.c), shown: pct0(Math.abs(down.c)), exact: `${fmt(Math.abs(down.c))}%` },
    caveat: 'ירידה אינה בהכרח דבר רע. היא יכולה לנבוע משינוי בביקוש או בדרך הספירה.', link: `/unit/${down.s.unit}`, services: changers.slice(-4).map((x) => x.s.id),
  });

  const high = services.filter((s) => s.cr[last] > 100 && s.metrics.opened[last].v >= 100).sort((x, y) => y.cr[last] - x.cr[last]);
  if (high.length > 1) ins({
    id: 'clearance', kicker: 'סוגרים יותר ממה שנפתח', title: `${high.length} שירותים סגרו יותר משנפתח ב-${last}`,
    text: 'כשסוגרים יותר תיקים ממה שנפתח, פחות תיקים ממתינים.',
    detail: high.slice(0, 3).map((s) => ({ label: s.name, unit: s.unit, value: `${fmt(s.cr[last])}%` })), detailLead: 'היחס הגבוה ביותר:',
    figure: { value: high.length, shown: String(high.length), exact: String(high.length) },
    caveat: 'היחס מחושב רק כששני המספרים פורסמו באותו מקור ובאותה שנה.', link: '/activity', services: high.slice(0, 6).map((s) => s.id),
  });

  const fresh = a.datasets.filter((d) => d.updated?.slice(0, 7) === a.meta.collectedAt.slice(0, 7));
  ins({
    id: 'opendata', kicker: 'מידע פתוח', title: `${a.datasets.length} מאגרים של המשרד פתוחים לכולם`,
    text: `${fresh.length} מהם עודכנו בחודש שבו נאסף המידע לאתר.`,
    figure: { value: a.datasets.length, shown: String(a.datasets.length), exact: String(a.datasets.length) },
    caveat: 'אלה המאגרים שהאטלס קישר ליחידות. באתר data.gov.il יש מאגרים נוספים של המשרד.', link: '/open-data', units: [...new Set(a.datasets.flatMap((d) => d.units))],
  });

  const silent = a.units.filter((u) => !u.facts);
  if (silent.length) ins({
    id: 'silent', kicker: 'מה עוד לא פורסם', title: `על ${silent.length} יחידות לא מצאנו מספר פומבי`,
    text: 'חיפשנו בדוחות השנתיים, במאגרים הפתוחים, באתר הממשלתי ובפרסומי הכנסת.',
    figure: { value: silent.length, shown: String(silent.length), exact: String(silent.length) },
    caveat: 'ייתכן שקיים פרסום שלא מצאנו. אפשר לשלוח לנו קישור דרך עמוד המקורות.', link: '/data', units: silent.map((u) => u.id),
  });

  const rights = a.units.filter((u) => u.topics.includes('human-rights') || u.values.includes('individual-rights'));
  ins({
    id: 'rights', kicker: 'זכויות הפרט', title: `${rights.length} יחידות שומרות על זכויות הפרט`,
    text: 'הן פזורות בכל חלקי המשרד, והתרשים הארגוני לא מראה את זה.',
    figure: { value: rights.length, shown: String(rights.length), exact: String(rights.length) },
    caveat: 'השיוך לנושאים ולערכים הוא סיווג של האטלס, ולא של המשרד.', link: '/topic/human-rights', units: rights.map((u) => u.id),
  });
  const ju = new Set(a.journeys.flatMap((j) => j.steps.flatMap((s) => s.units)));
  ins({
    id: 'journeys', kicker: 'מסעות חיים', title: `${ju.size} יחידות מלוות ${a.journeys.length} אירועי חיים`,
    text: 'קניית דירה, הקמת עסק, מוות במשפחה, חובות ועוד.',
    figure: { value: ju.size, shown: String(ju.size), exact: String(ju.size) },
    caveat: 'המסעות מראים אילו יחידות מעורבות. הם אינם ייעוץ משפטי.', link: '/journeys',
  });
  return out;
}
