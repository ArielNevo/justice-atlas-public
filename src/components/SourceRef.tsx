import { useAtlas } from '../lib/data';
import type { Value } from '../lib/types';
import { SOURCE_KIND } from '../lib/labels';

const pdfPage = (url: string, page?: number | null) => (page && /\.pdf($|\?)/i.test(url) ? `${url}#page=${page}` : url);

/** המקור של נתון: קישור לפרסום עצמו, ולעמוד המדויק אם הוא ידוע */
export function SourceRef({ k, page, label = 'מקור:' }: { k: string; page?: number | null; label?: string }) {
  const { source } = useAtlas();
  const s = source.get(k);
  if (!s) return null;
  return (
    <p className="source-ref">
      {label}{' '}
      <a href={pdfPage(s.url, page)} target="_blank" rel="noreferrer">
        {s.title}
        {page ? `, עמוד ${page}` : ''}
      </a>{' '}
      <span className="muted">
        · {s.publisher} · {SOURCE_KIND[s.kind]}
        <span className="sr-only"> (נפתח בחלון חדש)</span>
      </span>
    </p>
  );
}

/** כל המקורות של שורת ערכים: שורה לכל פרסום, עם כל העמודים שמהם נלקחו המספרים */
export function SourcesOf({ values }: { values: Value[] }) {
  const { source } = useAtlas();
  const pages = new Map<string, Set<number>>();
  values.forEach((v) => {
    const set = pages.get(v.src) ?? new Set<number>();
    if (v.page) set.add(v.page);
    pages.set(v.src, set);
  });
  return (
    <div className="source-refs">
      {[...pages].map(([k, set]) => {
        const list = [...set].sort((a, b) => a - b);
        const s = source.get(k);
        if (!s || list.length < 2) return <SourceRef key={k} k={k} page={list[0]} />;
        return (
          <p key={k} className="source-ref">
            מקור:{' '}
            <a href={s.url} target="_blank" rel="noreferrer">
              {s.title}
            </a>
            , עמודים{' '}
            {list.map((n, i) => (
              <span key={n}>
                {i > 0 && ', '}
                <a href={pdfPage(s.url, n)} target="_blank" rel="noreferrer" aria-label={`עמוד ${n} במקור`}>
                  {n}
                </a>
              </span>
            ))}{' '}
            <span className="muted">
              · {s.publisher} · {SOURCE_KIND[s.kind]}
              <span className="sr-only"> (נפתח בחלון חדש)</span>
            </span>
          </p>
        );
      })}
    </div>
  );
}
