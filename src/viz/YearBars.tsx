import { fmt, showValue } from '../lib/format';
import type { Value, YearMap } from '../lib/types';

/** שורה לכל שנה, מהישנה לחדשה, כך שהמספר המלא תמיד נקרא. שנה חלקית מסומנת בקווקוו. */
export default function YearBars({ values, color, label, unit = '' }: { values: YearMap<Value>; color: string; label: string; unit?: string }) {
  const ys = Object.keys(values).sort();
  const max = Math.max(...ys.map((y) => values[y].v), 1);
  const partial = ys.some((y) => values[y].partial);
  return (
    <figure className="year-bars" role="group" aria-label={label}>
      <ul>
        {ys.map((y) => {
          const v = values[y];
          return (
            <li key={y}>
              <span className="yb-year num">{y}{v.partial ? '*' : ''}</span>
              <span className="yb-track" aria-hidden>
                <span className={'yb-bar' + (v.partial ? ' partial' : '')} style={{ width: `${Math.max(1, (v.v / max) * 100)}%`, ['--c' as string]: color }} />
              </span>
              <span className="yb-val num">{unit ? showValue(v, unit) : fmt(v.v)}</span>
            </li>
          );
        })}
      </ul>
      {partial && <figcaption className="tiny muted">* שנה חלקית: השנה עוד לא הסתיימה ביום האיסוף. אין להשוות אותה לשנים מלאות.</figcaption>}
    </figure>
  );
}
