// בונה את public/data/atlas.json ממקורות פומביים בלבד.
// קלט: data/public/units/*.json (נתונים שנאספו מפרסומים, עם ציטוט), data/public/series.json (ספירות שנתיות
// ממאגרי data.gov.il), data/public/datasets.mjs (לאיזה שירות שייך כל מאגר), data/public/ministry.json ו-data/taxonomy.
// הסקריפט לא מחשב מספרים חדשים חוץ משיעור סגירה ושינוי באחוזים, ונכשל כשנתון בלי מקור.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, cpSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from '../data/taxonomy/taxonomy.mjs';
import * as ST from '../data/taxonomy/story.mjs';
import * as E from '../data/taxonomy/editorial.mjs';
import { DATASETS, SERIES, SERVICE_FIX, DROP_FIGURES, CAVEATS, HIGHLIGHT } from '../data/public/datasets.mjs';
import { buildInsights } from './insights.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const P = (...x) => join(ROOT, 'data/public', ...x);
const readJson = (f, fallback) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : fallback);
const warn = [];
const fail = [];

const meta = readJson(P('meta.json'), { collectedAt: '2026-12-15' });
const LAST = '2025';
const PREV = '2024';
const nowYear = meta.collectedAt.slice(0, 4);
const series = readJson(P('series.json'), {});

// ─────────────────────────────── מקורות
const sources = new Map();
const byUrl = new Map();
const PRESS = /(calcalist|walla|13tv|globes|maariv|bizportal|jdn|ice|kikar|srugim|ha-makom)\.co\.il/;
const KIND = (s) =>
  PRESS.test(s.url) ? 'press'
  : /data\.gov\.il/.test(s.url) ? 'dataset'
  : /obudget|mof\.gov\.il.*budget|תקציב המדינה|ספר התקציב/i.test(s.url + ' ' + s.title) ? 'budget'
  : /nevo\.co\.il|wikisource|fs\.knesset|main\.knesset|^חוק |^פקודת |החלטת ממשלה|\/policies\/dec/i.test(s.url + ' ' + s.title) || /^(חוק|פקודת|החלטת ממשלה)/.test(s.title) ? 'law'
  : /\.pdf($|\?)|דוח|דו"ח|דין וחשבון|שנתון|report/i.test(s.url + ' ' + s.title) ? 'report' : 'web';
function addSource(s) {
  if (!s?.url || !/^https?:\/\//.test(s.url)) throw new Error(`מקור בלי כתובת: ${JSON.stringify(s)}`);
  const url = s.url.trim();
  if (byUrl.has(url)) return byUrl.get(url);
  const key = 's' + (sources.size + 1);
  sources.set(key, { key, title: s.title.trim(), publisher: (s.publisher || '').trim(), url, year: s.year ? String(s.year) : null, kind: s.kind || (/^(מענה|תשובה) לבקשת חופש מידע/.test(s.title) ? 'foi' : KIND(s)) });
  byUrl.set(url, key);
  return key;
}
const dsUrl = (d) => `https://data.gov.il/he/datasets/ministry_of_justice/${d.id}`;
for (const d of DATASETS) addSource({ title: d.title, publisher: 'משרד המשפטים, data.gov.il', url: dsUrl(d), year: d.updated?.slice(0, 4), kind: 'dataset' });
const datasetById = new Map(DATASETS.map((d) => [d.id, d]));

// ─────────────────────────────── יחידות
const activityOf = (name, text) => {
  const hit = (t) => T.ACTIVITIES.find((a) => a.keywords.some((k) => t.includes(k)));
  return (hit(name) || hit(text || '') || { id: 'public-service' }).id;
};
const METRICS = ['opened', 'closed', 'inventory'];
const spell = (t) => (t ? E.SPELLING.reduce((x, [a, b]) => x.replace(a, b), t) : t);
const STAFFING = /תקנים|תקן |מצבה|עובדים מועסקים|מספר העובדים|משרות|איוש/;

const units = T.UNITS.map((base) => {
  const raw = readJson(P('units', base.id + '.json'), null);
  if (!raw) warn.push(`אין קובץ איסוף ליחידה ${base.id}`);
  const r = raw || { services: [], figures: [], changes: [], links: [], sources: {} };
  const key = {};
  for (const [k, s] of Object.entries(r.sources || {})) key[k] = addSource(s);
  const srcOf = (k, where) => {
    if (!key[k]) fail.push(`${base.id}: מקור לא מוכר "${k}" ב${where}`);
    return key[k];
  };

  const services = (r.services || []).map((s) => ({
    name: spell(s.name), text: spell(s.text), src: s.src ? srcOf(s.src, `שירות ${s.name}`) : null,
    counts: {}, metrics: {}, facts: [], caveat: null,
  }));
  const find = (name) => services.find((s) => s.name === spell(name));
  for (const [name, patch] of Object.entries(SERVICE_FIX[base.id] || {})) {
    const s = find(name);
    if (!s) services.push({ name, text: patch.text, src: patch.src ? addSource(patch.src) : null, counts: {}, metrics: {}, facts: [], caveat: null });
    else Object.assign(s, patch);
  }

  // סדרות מהמאגרים הפתוחים קודמות: יש בהן כמה שנים, והן מתעדכנות
  for (const m of SERIES.filter((x) => x.unit === base.id)) {
    const d = datasetById.get(m.dataset);
    if (!d) { fail.push(`סדרה של ${base.id}: מאגר לא מוכר ${m.dataset}`); continue; }
    let s = find(m.service);
    if (!s) { s = { name: m.service, text: m.text, src: byUrl.get(dsUrl(d)), counts: {}, metrics: {}, facts: [], caveat: null }; services.push(s); }
    const years = {};
    for (const rid of m.resources) {
      const set = series[rid]?.series?.[m.series];
      if (!set) { fail.push(`אין ספירות למאגר ${rid}/${m.series}`); continue; }
      for (const [y, c] of Object.entries(set)) {
        if (!/^20\d\d$/.test(y) || y < (m.from || '2021') || y > (m.to || nowYear)) continue;
        if ((m.skip || []).includes(y)) continue;
        const n = m.group ? (c[m.group] ?? 0) : c[''] ?? Object.values(c).reduce((a, b) => a + b, 0);
        years[y] = (years[y] || 0) + n;
      }
    }
    const vals = {};
    for (const [y, v] of Object.entries(years)) vals[y] = { v, src: byUrl.get(dsUrl(d)), ...((y === nowYear || (m.partial || []).includes(y)) && { partial: true }) };
    if (s.metrics[m.metric]) { s.facts.push({ label: m.count, unit: '', metric: m.metric, values: vals }); continue; }
    s.metrics[m.metric] = vals;
    s.counts[m.metric] = m.count;
    if (m.caveat) s.caveat = m.caveat;
  }

  // נתונים מהדוחות: אותה תווית בכמה שנים היא סדרה אחת
  const groups = new Map();
  (r.figures || []).forEach((f, i) => {
    const id = `${base.id}:${i}`;
    if (DROP_FIGURES.has(`${base.id}|${f.label}`) || DROP_FIGURES.has(`${base.id}|${f.label}|${f.year}`)) return;
    if (STAFFING.test(f.label)) { warn.push(`נתון כוח אדם הושמט: ${base.id} / ${f.label}`); return; }
    if (f.ok === false) return;
    if (typeof f.value !== 'number' || Number.isNaN(f.value)) { fail.push(`${id}: ערך לא מספרי`); return; }
    if (!f.year || !/^20\d\d/.test(String(f.year))) { fail.push(`${id}: שנה חסרה (${f.label})`); return; }
    const g = `${f.service || ''}|${f.metric}|${f.label}|${f.unit || ''}`;
    if (!groups.has(g)) groups.set(g, { service: f.service, metric: f.metric, label: spell(f.label), unit: f.unit || '', values: {} });
    const y = String(f.year).slice(0, 4);
    if (groups.get(g).values[y]) { warn.push(`${base.id}: שני ערכים לאותה שנה (${f.label}, ${y})`); return; }
    groups.get(g).values[y] = {
      v: f.value, src: srcOf(f.src, f.label), page: f.page || null,
      ...(f.quote === '[image]' ? { image: true } : { quote: f.quote }),
      ...((f.partial || y === nowYear) && { partial: true }),
    };
  });
  const ordered = [...groups.values()].sort((a, b) => Object.keys(b.values).length - Object.keys(a.values).length);
  for (const g of ordered) {
    let s = g.service ? find(g.service) : null;
    if (!s) {
      s = find('נתונים נוספים');
      if (!s) { s = { name: 'נתונים נוספים', text: 'מספרים שפורסמו על פעילות היחידה ואינם שייכים לשירות אחד.', src: null, counts: {}, metrics: {}, facts: [], caveat: null }; services.push(s); }
    }
    // כמות רגילה הופכת למדד המרכזי של השירות; כל השאר נשמר כנתון נוסף
    if (METRICS.includes(g.metric) && !g.unit && !s.metrics[g.metric] && s.name !== 'נתונים נוספים') {
      s.metrics[g.metric] = g.values;
      s.counts[g.metric] = g.label;
    } else s.facts.push({ label: g.label, unit: g.unit, metric: g.metric, values: g.values });
  }

  const full = (m) => Object.keys(m || {}).filter((y) => !m[y].partial).sort();
  const out = services.map((s, i) => {
    const cr = {};
    for (const y of full(s.metrics.opened)) {
      const a = s.metrics.opened[y], b = s.metrics.closed?.[y];
      // שיעור סגירה רק כששני המספרים מאותו מקור ומאותה שנה, ורק אם לא סומן שאינם בני השוואה
      if (b && !b.partial && a.v > 0 && a.src === b.src && !CAVEATS.noRate.has(`${base.id}|${s.name}`)) cr[y] = (b.v / a.v) * 100;
    }
    const main = METRICS.map((k) => [k, full(s.metrics[k])]).filter(([, ys]) => ys.length).sort((a, b) => (a[0] === 'inventory') - (b[0] === 'inventory') || b[1].at(-1).localeCompare(a[1].at(-1)))[0];
    let change = null, span = null;
    if (main && main[1].length > 1) {
      const [p, q] = main[1].slice(-2);
      const a = s.metrics[main[0]][p].v, b = s.metrics[main[0]][q].v;
      if (Number(q) - Number(p) === 1 && a > 0) { change = ((b - a) / a) * 100; span = [p, q]; }
    }
    return {
      id: `${base.id}:${i}`, unit: base.id, name: s.name, text: s.text, src: s.src, activity: activityOf(s.name, s.text),
      counts: s.counts, metrics: s.metrics, facts: s.facts, cr, change, span,
      latest: main ? { metric: main[0], year: main[1].at(-1), v: s.metrics[main[0]][main[1].at(-1)].v } : null,
      hasData: Object.keys(s.metrics).length > 0 || s.facts.length > 0,
      caveat: s.caveat,
    };
  });

  const facts = out.reduce((n, s) => n + Object.values(s.metrics).reduce((a, m) => a + Object.keys(m).length, 0) + s.facts.reduce((a, f) => a + Object.keys(f.values).length, 0), 0);
  const st = ST.UNIT_STORY[base.id];
  if (!st) fail.push(`אין שיוך לזכות ליחידה ${base.id}`);
  const u = {
    id: base.id, name: base.name, short: base.short, group: base.group,
    summaryPlain: E.SUMMARY_PLAIN[base.id], mission: spell(r.mission) || E.SUMMARY_PLAIN[base.id], law: spell(r.law) || null,
    services: out, changes: (r.changes || []).map((c) => ({ when: String(c.when), text: spell(c.text), src: srcOf(c.src, 'שינוי') })).sort((a, b) => b.when.localeCompare(a.when)),
    links: (r.links || []).filter((l) => /^https?:/.test(l.url)), topics: base.topics, keyTopics: base.topics.slice(0, 4), populations: base.populations, values: base.values,
    budget: null, gap: facts ? null : 'חיפשנו בדוח השנתי של המשרד, באתר הממשלתי, במאגרים הפתוחים ובפרסומי הכנסת, ולא מצאנו מספר על פעילות היחידה.',
    facts, story: st && { rights: st.rights, guard: st.guard, glyph: st.glyph }, highlight: null, sources: [],
  };
  const vols = out.filter((s) => s.latest && s.latest.metric !== 'inventory').sort((a, b) => b.latest.v - a.latest.v);
  const all = out.flatMap((s) => [...Object.entries(s.metrics).map(([k, values]) => ({ s, label: s.counts[k], unit: '', values })), ...s.facts.map((x) => ({ s, ...x }))]);
  const chosen = HIGHLIGHT[base.id] && all.find((x) => x.label === HIGHLIGHT[base.id]);
  if (HIGHLIGHT[base.id] && !chosen) warn.push(`מספר מרכזי לא נמצא: ${base.id} / ${HIGHLIGHT[base.id]}`);
  const pick = (f, rule, ruleText) => {
    const y = Object.keys(f.values).sort().at(-1);
    u.highlight = { rule, ruleText, service: f.s.id, label: f.label, value: f.values[y].v, unit: f.unit, year: y, src: f.values[y].src };
  };
  if (chosen) pick(chosen, 'editor', 'נתון שבחרו עורכי האטלס');
  else if (vols.length) {
    const s = vols[0];
    const v = s.metrics[s.latest.metric][s.latest.year];
    u.highlight = { rule: 'volume', ruleText: 'השירות עם ההיקף הגדול ביותר שפורסם', service: s.id, label: s.counts[s.latest.metric], value: s.latest.v, unit: '', year: s.latest.year, src: v.src };
  } else {
    if (all[0]) pick(all[0], 'fact', 'הנתון שנמצא בפרסומים');
  }
  return u;
});
const unitById = new Map(units.map((u) => [u.id, u]));

// ─────────────────────────────── תקציב, יעדים וציר זמן
const min = readJson(P('ministry.json'), null);
const budgetRaw = readJson(P('budget.json'), null);
let budget = null;
if (budgetRaw) {
  const src = addSource(budgetRaw.source);
  const last = budgetRaw.years.at(-1);
  budget = {
    src, years: budgetRaw.years, year: last, total: budgetRaw.total,
    programs: budgetRaw.programs.map((p) => ({ code: p.code, name: p.name, unit: T.UNITS.find((u) => u.budget === p.code)?.id || null, amount: p.amount })),
  };
  for (const b of T.UNITS.filter((u) => u.budget)) {
    const p = budgetRaw.programs.find((x) => x.code === b.budget) || budgetRaw.extra?.find((x) => x.code === b.budget);
    if (!p) { warn.push(`אין בתקציב תכנית ${b.budget} (${b.id})`); continue; }
    unitById.get(b.id).budget = { code: p.code, name: p.name, amount: p.amount, src };
  }
  // תכנית אחת שמשרתת שתי יחידות: אותו סכום מוצג בשתיהן, ומסומן כמשותף
  for (const [code, ids] of Object.entries(budgetRaw.shared || {})) {
    const p = budgetRaw.programs.find((x) => x.code === code);
    for (const id of ids) unitById.get(id).budget = { code, name: p.name, amount: p.amount, src, shared: true };
  }
}
const goals = (min?.goals || []).map((g) => ({ goal: spell(g.goal), directions: (g.directions || []).map(spell), src: addSource(min.sources[g.src]) }));
const timeline = [
  ...units.flatMap((u) => u.changes.map((c) => ({ ...c, unit: u.id }))),
  ...(min?.changes || []).map((c) => ({ when: String(c.when), text: spell(c.text), src: addSource(min.sources[c.src]), unit: null })),
].sort((a, b) => b.when.localeCompare(a.when))
  // אותו שינוי שמופיע בשתי יחידות (אותו מקור ואותו חודש) נספר פעם אחת
  .filter((c, i, all) => all.findIndex((x) => x.src === c.src && x.when === c.when) === i);

// ─────────────────────────────── קישור המסעות לשירותים
const journeys = T.JOURNEYS.map((j) => ({
  ...j,
  steps: j.steps.map(({ svc = [], ...s }) => ({
    ...s,
    services: [...new Set(svc.map(([uid, match]) => {
      const hit = unitById.get(uid).services.find((x) => x.name.includes(match) && x.hasData) || unitById.get(uid).services.find((x) => x.name.includes(match));
      if (!hit) warn.push(`מסע ${j.id}: אין שירות "${match}" ביחידה ${uid}`);
      return hit?.id;
    }).filter(Boolean))],
  })),
}));

// ─────────────────────────────── האנשים והמבנה
const MEDIA = join(ROOT, 'public/media');
const PORTRAITS = new Set(existsSync(join(MEDIA, 'people')) ? readdirSync(join(MEDIA, 'people')).map((f) => f.replace(/\.\w+$/, '')) : []);
const managers = [
  ...readJson(join(ROOT, 'data/taxonomy/managers.json'), []).map((m) => {
    const hidden = !!m.hidden || !m.name;
    const k = String(m.n).padStart(2, '0');
    return {
      n: m.n, unit: ST.MANAGER_UNIT[m.n] || null, unitName: m.unitName, name: hidden ? null : m.name, role: hidden ? null : m.role,
      since: hidden ? null : m.since ?? null, sinceKind: hidden ? null : m.sinceKind ?? null, term: hidden ? null : m.term ?? null,
      status: m.status, verify: !!m.verify, hidden,
      portrait: !hidden && PORTRAITS.has(k) ? `people/${k}.webp` : null,
      photoCredit: hidden ? null : m.photoCredit ?? null, photoSource: hidden ? null : m.photoSource ?? null, source: hidden ? null : m.source ?? null,
      ...(m.level && { level: m.level }), ...(m.orgId && { orgId: m.orgId }), ...(m.aka && { aka: m.aka }), ...(m.office && { office: m.office }), ...(m.former && { former: true }), ...(m.note && { note: m.note }),
    };
  }),
  ...ST.EXTRA_MANAGERS.map((m) => ({ ...m, since: null, verify: false, hidden: false, portrait: PORTRAITS.has(String(m.n)) ? `people/${m.n}.webp` : null, photoCredit: 'על בסיס צילום של ד"ר אריאל נבו' })),
];

let seq = 0;
function buildOrg(node) {
  const u = node.unit ? unitById.get(node.unit) : null;
  if (node.unit && !u) fail.push(`מבנה: יחידה לא מוכרת ${node.unit}`);
  const out = {
    id: node.id || (u ? `u:${u.id}` : `n${++seq}`), name: u ? u.short : node.name, full: u ? u.name : node.full || node.name,
    kind: u ? 'unit' : node.kind || 'sub', unit: u ? u.id : null, note: node.note || null, independent: !!node.independent,
    rights: u ? u.story?.rights || [] : node.rights || [], glyph: u ? u.story?.glyph : node.glyph || null, guard: u ? u.story?.guard : node.guard || null,
    children: (node.children || []).map(buildOrg),
  };
  if (u && !out.children.length)
    out.children = u.services.filter((s) => s.name !== 'נתונים נוספים').map((s) => ({
      id: `${out.id}:s${s.id.split(':')[1]}`, name: s.name, full: s.name, kind: 'service', unit: u.id, svc: Number(s.id.split(':')[1]), children: [], rights: out.rights,
      latest: s.latest && { v: s.latest.v, year: s.latest.year },
    }));
  return out;
}
const org = buildOrg(ST.ORG);
const orgNode = (id, n = org) => (n.id === id ? n : n.children.reduce((f, c) => f || orgNode(id, c), null));
const peopleGroups = ST.PEOPLE_GROUPS.map((g) => ({
  id: g.id, name: g.name, lead: g.lead,
  parts: g.parts.map((p) => {
    const node = p.cluster ? orgNode(p.cluster) : null;
    if (p.cluster && !node) throw new Error(`קבוצת אנשים: אשכול לא מוכר ${p.cluster}`);
    let kids = node ? node.children.slice() : [];
    if (p.first) {
      // מי שמוצגים ראשונים, לפי הסדר: יחידה מהאשכול, או תפקיד שנמצא במקום אחר במבנה
      const top = p.first.map((id) => kids.find((c) => c.unit === id) || orgNode(id));
      if (top.some((c) => !c)) throw new Error(`קבוצת אנשים: ראשונים לא מוכרים ${p.first}`);
      kids = [...top, ...kids.filter((c) => !top.includes(c))];
    }
    const people = node
      ? kids.flatMap((c) => managers.filter((m) => (c.unit ? m.unit === c.unit : m.orgId === c.id)))
      : managers.filter((m) => m.unit === p.unit && (!p.level || (p.level === 'district') === (m.level === 'district')));
    return { name: p.name || node?.name || null, note: p.note || null, people: people.map((m) => m.n) };
  }),
}));
const seen = peopleGroups.flatMap((g) => g.parts.flatMap((p) => p.people));
managers.forEach((m) => seen.filter((n) => n === m.n).length !== 1 && fail.push(`אדם ${m.n}: צריך להופיע בדיוק בקבוצה אחת`));
const areas = ST.UNIT_AREAS.map((a) => {
  const n = orgNode(a.cluster);
  return { id: a.art, art: a.art, name: a.name || n.name, lead: a.lead, meet: a.meet, ...(a.meetLabel && { meetLabel: a.meetLabel }), units: n.children.filter((c) => c.unit).map((c) => c.unit) };
});

// ─────────────────────────────── איסוף המקורות של כל יחידה
for (const u of units) {
  const used = new Set();
  for (const s of u.services) {
    if (s.src) used.add(s.src);
    for (const m of Object.values(s.metrics)) for (const v of Object.values(m)) used.add(v.src);
    for (const f of s.facts) for (const v of Object.values(f.values)) used.add(v.src);
  }
  u.changes.forEach((c) => used.add(c.src));
  if (u.budget) used.add(u.budget.src);
  u.sources = [...used].filter(Boolean);
}
const usedAll = new Set([...units.flatMap((u) => u.sources), ...goals.map((g) => g.src), ...timeline.map((t) => t.src), ...(budget ? [budget.src] : []), ...DATASETS.map((d) => byUrl.get(dsUrl(d)))]);

const services = units.flatMap((u) => u.services);
const atlas = {
  meta: { title: 'Justice Atlas | משרד המשפטים בנתונים פומביים', builtAt: new Date().toISOString().slice(0, 10), collectedAt: meta.collectedAt },
  totals: {
    units: units.length, unitsWithFacts: units.filter((u) => u.facts).length, services: services.length, servicesWithData: services.filter((s) => s.hasData).length,
    facts: units.reduce((n, u) => n + u.facts, 0), sources: usedAll.size, topics: T.TOPICS.length, journeys: journeys.length, datasets: DATASETS.length,
  },
  years: { last: LAST, prev: PREV },
  groups: T.GROUPS, domains: T.DOMAINS, topics: T.TOPICS, populations: T.POPULATIONS, values: T.VALUES,
  activities: T.ACTIVITIES.map(({ keywords, ...a }) => a), journeys, links: T.LINKS, units, insights: [],
  story: { ...ST.STORY, rights: ST.RIGHTS, org, managers, peopleGroups, areas },
  editorial: { glossary: E.GLOSSARY, synonyms: E.SYNONYMS, families: E.FAMILIES, perspectives: E.PERSPECTIVES, journeyGroups: E.JOURNEY_GROUPS, journeyDisclaimer: E.JOURNEY_DISCLAIMER },
  sources: [...sources.values()].filter((s) => usedAll.has(s.key)),
  datasets: DATASETS.map((d) => ({ id: d.id, title: d.title, about: d.about, url: dsUrl(d), updated: d.updated, records: d.records ?? null, units: d.units })),
  ministry: { budget, goals, goalsNote: min?.goalsNote || null, timeline },
};
atlas.insights = buildInsights(atlas);

if (fail.length) {
  console.error(`הבנייה נעצרה (${fail.length}):\n - ` + fail.join('\n - '));
  process.exit(1);
}
mkdirSync(join(ROOT, 'public/data'), { recursive: true });
writeFileSync(join(ROOT, 'public/data/atlas.json'), JSON.stringify(atlas));
console.log(`יחידות ${atlas.totals.units} (עם נתון פומבי ${atlas.totals.unitsWithFacts}) | שירותים ${atlas.totals.services} | נתונים ${atlas.totals.facts} | מקורות ${atlas.totals.sources} | מאגרים ${atlas.totals.datasets} | תובנות ${atlas.insights.length}`);
if (warn.length) console.log(`הערות (${warn.length}):\n - ` + warn.join('\n - '));
