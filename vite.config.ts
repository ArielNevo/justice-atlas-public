import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// גרסת הנתונים נכנסת לכתובת, כדי שעדכון יגיע לכולם מיד והקובץ יישמר במטמון עד אז
const dataUrl = `data/atlas.json?v=${createHash('sha256').update(readFileSync('public/data/atlas.json')).digest('hex').slice(0, 10)}`;

/** הנתונים ורכיב האתר מתחילים לרדת עם העמוד, ולא אחרי שהקוד הראשון רץ */
const preload: Plugin = {
  name: 'atlas-preload',
  transformIndexHtml: {
    order: 'post',
    handler(_html, ctx) {
      if (!ctx.bundle) return [];
      const app = Object.keys(ctx.bundle).find((f) => /AtlasApp.*\.js$/.test(f));
      return [
        { tag: 'link', attrs: { rel: 'preload', href: `./${dataUrl}`, as: 'fetch', crossorigin: 'anonymous' }, injectTo: 'head' },
        ...(app ? [{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `./${app}` }, injectTo: 'head' as const }] : []),
      ];
    },
  },
};

// base יחסי כדי שהאתר יעבוד גם ב-GitHub Pages תחת תת-נתיב
export default defineConfig(({ command }) => ({
  base: './',
  plugins: [react(), preload],
  define: { __DATA_URL__: JSON.stringify(command === 'build' ? dataUrl : 'data/atlas.json') },
  build: { chunkSizeWarningLimit: 900 },
}));
