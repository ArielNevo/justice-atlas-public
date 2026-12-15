// צילומי מסך של עמודי האתר, בדסקטופ ובמובייל.
// שימוש: node scripts/screens.mjs before|after   (שרת הפיתוח צריך לרוץ)
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, launch, openAtlas, go } from './browser.mjs';

const label = process.argv[2] ?? 'after';
const out = join(ROOT, 'docs/screenshots', label);
mkdirSync(out, { recursive: true });
const SKIP_INTRO = { atlas_tour_seen: '1', atlas_perspective: '' };

const ALL = ['', 'rights', 'units', 'unit/general-guardian', 'unit/mabatan', 'activity', 'time', 'overview', 'open-data', 'data', 'people', 'person/30', 'insights', 'journey/buy-home', 'value', 'space', 'populations', 'topic/human-rights', 'search?q=ירושה'];
const shots = (process.argv[3] ? process.argv[3].split(',') : ALL).map((h) => ({ name: h.replace(/[^\w-]+/g, '_') || 'home', hash: '#/' + h }));

const browser = await launch();
for (const [dev, opts] of [['desktop', { width: 1280, height: 900 }], ['mobile', { width: 375, height: 812, mobile: true }]]) {
  const { ctx, page } = await openAtlas(browser, { ...opts, storage: SKIP_INTRO });
  for (const s of shots) {
    await go(page, s.hash, 2200);
    if (s.el) await page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView(), s.el);
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(out, `${s.name}-${dev}.png`), fullPage: !s.el });
    console.log('saved', `${label}/${s.name}-${dev}.png`);
  }
  await ctx.close();
}
await browser.close();
