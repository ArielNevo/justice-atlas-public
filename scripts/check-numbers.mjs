// בדיקה: מספרי הכותרות באתר זהים לנתונים ב-public/data/atlas.json.
// מריצים מול שרת הפיתוח (npm run dev).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, openAtlas, go } from './browser.mjs';

const atlas = JSON.parse(readFileSync(fileURLToPath(new URL('../public/data/atlas.json', import.meta.url)), 'utf8'));
const t = atlas.totals;
const he = (n) => Math.round(n).toLocaleString('en-US');
const num = (s) => Number(String(s).replace(/[^\d.]/g, ''));
const results = [];
const check = (name, shown, expected) => results.push({ name, shown, expected, ok: String(shown).trim() === String(expected).trim() });

const b = await launch();
const { page } = await openAtlas(b, { width: 1280, height: 900, storage: { atlas_tour_seen: '1' } });

// דף הבית: שלושת המספרים
await go(page, '#/', 1800);
const stats = await page.$$eval('.stats-band .stat-value', (els) => els.map((e) => e.textContent.trim()));
const metas = await page.$$eval('.stats-band .stat-meta', (els) => els.map((e) => e.textContent));
check('בית: יחידות', stats[0], he(t.units));
check('בית: נתונים', stats[1], he(t.facts));
check('בית: שירותים', stats[2], he(t.services));
check('בית: יחידות עם מספר', num(metas[0]), t.unitsWithFacts);
check('בית: מקורות', num(metas[1]), t.sources);
check('בית: שירותים עם מספר', num(metas[2].replace('ל-', '')), t.servicesWithData);

// התובנות
await go(page, '#/insights', 1500);
const main = await page.textContent('main');
for (const i of atlas.insights) {
  check(`תובנה ${i.id}`, main.includes(i.title), true);
  check(`תובנה ${i.id}: המספר בכותרת`, i.title.includes(i.figure.shown), true);
}

// כל דפי היחידות: כל מספר שבנתונים מופיע בדף, וכל דף מציג את המקורות שלו
for (const u of atlas.units) {
  await go(page, `#/unit/${u.id}?depth=3`, 700);
  const text = await page.textContent('main');
  const missing = [];
  for (const s of u.services) for (const m of Object.values(s.metrics)) for (const v of Object.values(m)) if (!text.includes(v.v.toLocaleString('en-US')) && !text.includes(String(v.v))) missing.push(`${s.name}: ${v.v}`);
  const hrefs = new Set(await page.$$eval('main a[href^="http"]', (a) => a.map((x) => x.getAttribute('href').split('#')[0])));
  const noSrc = u.sources.filter((k) => !hrefs.has(atlas.sources.find((x) => x.key === k).url.split('#')[0]));
  check(`דף ${u.short}`, [missing.slice(0, 2).join(', '), noSrc.length ? `${noSrc.length} מקורות בלי קישור` : ''].filter(Boolean).join(' · ') || 'תקין', 'תקין');
}

// הסרט: פרק ראשון
await go(page, '#/?film=1', 1500);
const film = await page.$$eval('.fv-stats b', (els) => els.map((e) => e.textContent.trim()));
check('סרט: יחידות', film[0], he(t.units));
check('סרט: נתונים', film[1], he(t.facts));
await b.close();

const bad = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}: ${r.shown}${r.ok ? '' : ` (צפוי: ${r.expected})`}`);
console.log(`\n${results.length - bad.length}/${results.length} תקינים.`);
process.exitCode = bad.length ? 1 : 0;
