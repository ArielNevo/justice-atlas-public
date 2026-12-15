// משפט מסקנה אחד לכל עדשה, מחושב מהנתונים. אין כאן מספר שנכתב ידנית.
import type { Index } from './data';
import { big, pct0, prefix } from './hebrew';

const top = <T,>(m: Map<string, T[]>, name: (id: string) => string | undefined) => {
  const [id, list] = [...m.entries()].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
  return id ? { name: name(id) ?? id, n: list!.length } : null;
};

export function conclusion(path: string, idx: Index): string | null {
  const { atlas } = idx;
  const t = atlas.totals;
  const services = atlas.units.flatMap((u) => u.services);
  switch (path) {
    case '/overview': {
      const u = [...idx.unitsWithFacts].length;
      return `ב-${u} מתוך ${t.units} היחידות נמצאו מספרים שפורסמו לציבור. כל מספר באתר מקושר למקור שלו.`;
    }
    case '/units': {
      const u = [...atlas.units].sort((a, b) => b.facts - a.facts)[0];
      return `היחידה שנמצאו עליה הכי הרבה נתונים פומביים: ${u.short} (${big(u.facts)}).`;
    }
    case '/topics': {
      const x = top(idx.unitsByTopic, (id) => idx.topic.get(id)?.name);
      return x ? `הנושא שהכי הרבה יחידות נוגעות בו: ${x.name} (${x.n} יחידות).` : null;
    }
    case '/journeys': {
      const j = [...atlas.journeys].sort((a, b) => new Set(b.steps.flatMap((s) => s.units)).size - new Set(a.steps.flatMap((s) => s.units)).size)[0];
      const n = new Set(j.steps.flatMap((s) => s.units)).size;
      return `במסע "${j.name}" מעורבות הכי הרבה יחידות: ${n}.`;
    }
    case '/populations': {
      const x = top(idx.unitsByPopulation, (id) => idx.population.get(id)?.name);
      return x ? `האוכלוסייה שהכי הרבה יחידות משרתות: ${x.name} (${x.n} יחידות).` : null;
    }
    case '/value': {
      const x = top(idx.unitsByValue, (id) => idx.value.get(id)?.name);
      return x ? `הערך שהכי הרבה יחידות תורמות לו: ${x.name} (${x.n} יחידות).` : null;
    }
    case '/activity': {
      const last = atlas.years.last;
      const withCr = services.filter((s) => s.cr[last] != null || s.cr[atlas.years.prev] != null);
      const ok = withCr.filter((s) => (s.cr[last] ?? s.cr[atlas.years.prev])! >= 100).length;
      return withCr.length ? `${ok} מתוך ${withCr.length} השירותים שפרסמו גם כמה נפתח וגם כמה הסתיים, סיימו לפחות כמספר שנפתח.` : null;
    }
    case '/time': {
      const ch = services.filter((s) => s.change != null);
      const up = ch.filter((s) => s.change! > 0).length;
      const down = ch.filter((s) => s.change! < 0).length;
      return `מתוך ${ch.length} שירותים שאפשר להשוות בין שתי שנים, ${up} גדלו ו-${down} קטנו.`;
    }
    case '/space': {
      // זוגות יחידות שחולקות נושא: כמה מהם בקבוצות ארגוניות שונות
      const pairs = new Set<string>();
      let cross = 0;
      for (const list of idx.unitsByTopic.values())
        for (let i = 0; i < list.length; i++)
          for (let j = i + 1; j < list.length; j++) {
            const k = [list[i].id, list[j].id].sort().join('|');
            if (pairs.has(k)) continue;
            pairs.add(k);
            if (list[i].group !== list[j].group) cross++;
          }
      return `${pct0((cross / pairs.size) * 100)} מהזוגות של יחידות שחולקות נושא נמצאים בקבוצות ארגוניות שונות. את הקשרים האלה התרשים הארגוני לא מראה.`;
    }
    case '/data': {
      return `${big(t.facts)} נתונים מתוך ${t.sources} מקורות פומביים. ב-${t.units - t.unitsWithFacts} יחידות לא נמצא מספר שפורסם.`;
    }
    case '/open-data': {
      const n = atlas.datasets.filter((d) => d.updated >= atlas.meta.collectedAt.slice(0, 7)).length;
      return `${t.datasets} מאגרים פתוחים של המשרד נמצאים באתר הנתונים הממשלתי. ${n} מהם עודכנו בחודש האיסוף.`;
    }
    case '/insights': 
      return `${atlas.insights.length} תובנות שחושבו מהנתונים הפומביים, כל אחת עם ההסתייגות שלה.`;
    default:
      return null;
  }
}

export { prefix };
