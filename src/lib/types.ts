// טיפוסי הנתונים שהסקריפט scripts/build-public.mjs מייצר (public/data/atlas.json)

/** מקור פומבי: מסמך, מאגר או דף שכל אדם יכול לפתוח */
export interface Source {
  key: string;
  title: string;
  publisher: string;
  url: string;
  year?: string | null;
  kind: 'report' | 'dataset' | 'law' | 'budget' | 'foi' | 'press' | 'web';
}

/** ערך אחד בשנה אחת, עם המקור שלו */
export interface Value {
  v: number;
  src: string;
  page?: number | null;
  quote?: string | null;
  /** השנה עוד לא הסתיימה במועד האיסוף */
  partial?: boolean;
  /** נקרא מתוך תמונה או תרשים במסמך */
  image?: boolean;
}

export type YearMap<T> = Record<string, T>;

export type MetricKey = 'opened' | 'closed' | 'inventory';

/** נתון נוסף על השירות: משך טיפול, שיעור, סכום */
export interface Fact {
  label: string;
  unit: string;
  metric: 'days' | 'percent' | 'money' | 'other' | 'opened' | 'closed' | 'inventory';
  values: YearMap<Value>;
}

export interface Service {
  id: string;
  unit: string;
  name: string;
  /** משפט אחד: מה מקבלים כאן */
  text: string;
  src: string | null;
  activity: string;
  /** מה בדיוק נספר בכל מדד, בלשון המקור */
  counts: Partial<Record<MetricKey, string>>;
  metrics: Partial<Record<MetricKey, YearMap<Value>>>;
  facts: Fact[];
  cr: YearMap<number>;
  change: number | null;
  /** השנתיים האחרונות המלאות שאפשר להשוות */
  span: [string, string] | null;
  latest: { metric: MetricKey; year: string; v: number } | null;
  hasData: boolean;
  /** הסתייגות שחשוב לדעת לפני שמשתמשים במספר */
  caveat?: string | null;
}

export interface UnitBudget {
  code: string;
  name: string;
  /** תקציב נטו מקורי במיליוני ש"ח, לפי שנה */
  amount: YearMap<number>;
  shared?: boolean;
  src: string;
}

export interface UnitChange {
  when: string;
  text: string;
  src: string;
}

export interface Unit {
  id: string;
  name: string;
  short: string;
  group: string;
  /** מה היחידה עושה, במשפט פשוט. ניסוח עריכתי לפי המקורות הפומביים. */
  summaryPlain: string;
  mission: string;
  law: string | null;
  services: Service[];
  changes: UnitChange[];
  links: { label: string; url: string }[];
  topics: string[];
  populations: string[];
  values: string[];
  keyTopics: string[];
  budget: UnitBudget | null;
  /** כל המקורות שהיחידה נשענת עליהם */
  sources: string[];
  /** מה חיפשנו ולא מצאנו */
  gap: string | null;
  /** כמה ערכים פומביים נאספו (שירות × מדד × שנה) */
  facts: number;
  story?: { rights: string[]; guard: string; glyph: string };
  highlight: Highlight | null;
}

export interface Highlight {
  rule: 'volume' | 'fact';
  ruleText: string;
  service: string;
  label: string;
  value: number;
  unit: string;
  year: string;
  src: string;
}

export interface Group {
  id: string;
  name: string;
  short: string;
  color: string;
  description: string;
}

export interface Domain {
  id: string;
  name: string;
  color: string;
}

export interface Topic {
  id: string;
  name: string;
  domain: string;
  description: string;
  frameworks: string[];
}

export interface Named {
  id: string;
  name: string;
  description?: string;
}

export interface JourneyStep {
  title: string;
  text: string;
  units: string[];
  services: string[];
}

export interface Journey {
  id: string;
  name: string;
  icon: string;
  populations: string[];
  topics: string[];
  story: string;
  steps: JourneyStep[];
}

export interface Link {
  a: string;
  b: string;
  type: string;
  label: string;
  source: string;
}

export type PerspectiveId = 'gov' | 'employee' | 'citizen' | 'research';

export interface Insight {
  id: string;
  kicker: string;
  /** כותרת פשוטה, עד 10 מילים, עם מספר אחד */
  title: string;
  /** משפט אחד מתחת לכותרת */
  text: string;
  detailLead?: string;
  detail?: { label: string; unit?: string; value?: string }[];
  figure: { value: number; shown: string; exact: string };
  audience: PerspectiveId[];
  caveat: string;
  link: string;
  services?: string[];
  units?: string[];
}

/** מאגר פתוח של המשרד ב-data.gov.il */
export interface Dataset {
  id: string;
  title: string;
  about: string;
  url: string;
  updated: string;
  records: number | null;
  units: string[];
}

export interface Atlas {
  meta: {
    title: string;
    builtAt: string;
    /** מועד האיסוף מהמקורות */
    collectedAt: string;
  };
  totals: {
    units: number;
    unitsWithFacts: number;
    services: number;
    servicesWithData: number;
    facts: number;
    sources: number;
    topics: number;
    journeys: number;
    datasets: number;
  };
  /** שתי השנים האחרונות המלאות */
  years: { last: string; prev: string };
  groups: Group[];
  domains: Domain[];
  topics: Topic[];
  populations: Named[];
  values: Named[];
  activities: Named[];
  journeys: Journey[];
  links: Link[];
  units: Unit[];
  insights: Insight[];
  story: Story;
  editorial: Editorial;
  sources: Source[];
  datasets: Dataset[];
  ministry: {
    budget: {
      src: string;
      years: string[];
      year: string;
      total: YearMap<number>;
      programs: { code: string; name: string; unit: string | null; amount: YearMap<number> }[];
    } | null;
    goals: { goal: string; directions: string[]; src: string }[];
    goalsNote: string | null;
    timeline: { when: string; text: string; src: string; unit: string | null }[];
  };
}

/* ---------- שכבת הסיפור ---------- */

export interface Right {
  id: string;
  name: string;
  short: string;
  color: string;
  glyph: string;
  promise: string;
  how: string;
}

export interface OrgNode {
  id: string;
  name: string;
  full: string;
  kind: 'root' | 'branch' | 'cluster' | 'unit' | 'unit-like' | 'role' | 'sub' | 'service' | 'external';
  unit: string | null;
  note?: string | null;
  /** יחידה עצמאית באחריות השר, שאינה כפופה למנהל הכללי */
  independent?: boolean;
  rights: string[];
  glyph?: string | null;
  guard?: string | null;
  svc?: number;
  latest?: { v: number; year: string } | null;
  children: OrgNode[];
}

export interface Manager {
  n: number;
  unit: string | null;
  orgId?: string;
  unitName: string;
  name: string | null;
  role: string | null;
  since: string | null;
  sinceKind?: string | null;
  term?: string | null;
  status: string;
  verify: boolean;
  hidden: boolean;
  note?: string | null;
  portrait: string | null;
  photoCredit?: string | null;
  photoSource?: string | null;
  source?: string | null;
  /** תפקיד בתוך היחידה, מתחת לראש היחידה */
  level?: 'deputy' | 'district';
  /** תיאור האגף שהאדם מנהל בתוך היחידה: ניסוח ומספרים מעמוד רשמי */
  office?: { lead: string; text: string; points: string[]; figures: { value: string; label: string }[]; sourceLabel: string; sourceNote: string };
  /** כתיבים נוספים של השם, לחיפוש בלבד */
  aka?: string[];
  /** סיים/ה את התפקיד */
  former?: boolean;
}
/** תחום בכניסה הראשונה לעמוד היחידות */
export interface UnitArea {
  id: string;
  art: string;
  name: string;
  lead: string;
  meet: string;
  meetLabel?: string;
  units: string[];
}
export interface PeopleGroup {
  id: string;
  name: string;
  lead: string;
  parts: { name: string | null; note: string | null; people: number[] }[];
}

export interface Story {
  title: string;
  lead: string;
  chapters: { kicker: string; title: string; text: string }[];
  rights: Right[];
  org: OrgNode;
  managers: Manager[];
  peopleGroups: PeopleGroup[];
  areas: UnitArea[];
}

/* ---------- שכבה עריכתית: מילון, נקודות מבט ומשפחות ---------- */

export interface GlossaryTerm {
  term: string;
  definition: string;
  also: string[];
  plain?: string;
}

export interface Lens {
  to: string;
  q: string;
  name: string;
  mini?: string;
}

export interface Family {
  id: 'structure' | 'impact' | 'performance';
  name: string;
  tagline: string;
  q: string;
  gate?: Lens;
  lenses: Lens[];
}

export interface Perspective {
  id: PerspectiveId;
  name: string;
  icon: string;
  who: string;
  question: string;
  route: { to: string; label: string; why: string }[];
  emphasis: string[];
  hidden: string[];
  tone: string;
}

export interface Editorial {
  glossary: GlossaryTerm[];
  synonyms: Record<string, string[]>;
  families: Family[];
  perspectives: Perspective[];
  journeyGroups: { id: string; name: string; journeys: string[] }[];
  journeyDisclaimer: string;
}
