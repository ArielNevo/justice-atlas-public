import { lazy, Suspense, useEffect, useState } from 'react';
import type { Atlas } from './lib/types';

declare const __DATA_URL__: string;

const loadAtlasApp = () => import('./AtlasApp');
const AtlasApp = lazy(loadAtlasApp);

const fetchAtlas = () =>
  fetch(import.meta.env.BASE_URL + __DATA_URL__, import.meta.env.DEV ? { cache: 'no-cache' } : undefined).then((r) => {
    if (!r.ok) throw new Error('קובץ הנתונים לא נמצא');
    return r.json() as Promise<Atlas>;
  });

export default function App() {
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    void loadAtlasApp();
    fetchAtlas()
      .then((a) => alive && setAtlas(a))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [attempt]);

  if (failed)
    return (
      <main className="boot" role="alert">
        <p>הנתונים לא נטענו. בדקו את החיבור לאינטרנט ונסו שוב.</p>
        <button type="button" className="btn primary" onClick={() => setAttempt((n) => n + 1)}>
          לנסות שוב
        </button>
      </main>
    );
  const wait = (
    <div className="boot" role="status">
      טוען את האטלס…
    </div>
  );
  if (!atlas) return wait;
  return (
    <Suspense fallback={wait}>
      <AtlasApp atlas={atlas} />
    </Suspense>
  );
}
