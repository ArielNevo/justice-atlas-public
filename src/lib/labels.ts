import type { MetricKey } from './types';

export const METRIC_LABEL: Record<MetricKey, string> = {
  opened: 'התקבלו או נפתחו',
  closed: 'הסתיימו',
  inventory: 'היקף מצטבר',
};

export const METRIC_KEYS: MetricKey[] = ['opened', 'closed', 'inventory'];

/** "נפתחו ב-2025", "הסתיימו ב-2025" */
export const METRIC_SHORT: Record<MetricKey, string> = { opened: 'התקבלו', closed: 'הסתיימו', inventory: 'רשומים' };

export const SOURCE_KIND: Record<string, string> = {
  report: 'דוח',
  dataset: 'מאגר פתוח',
  law: 'חוק או החלטה',
  budget: 'ספר התקציב',
  foi: 'תשובה לבקשת מידע',
  press: 'כתבה בעיתונות',
  web: 'דף באינטרנט',
};
