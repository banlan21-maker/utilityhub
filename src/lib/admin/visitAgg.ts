// 방문 기록 원본 행을 통계로 모으는 계산 (DB 함수 admin_daily·admin_top 과 같은 규칙).
// 나라를 빼고 볼 때만 쓴다 — 평소 화면은 DB 함수가 계산한다.

export interface VisitRow {
  created_at: string;
  path: string;
  locale: string | null;
  referrer: string | null;
  country: string | null;
  device: string | null;
  visitor: string | null;
  kind: string;
  event: string | null;
}
export type VisitDim = 'path' | 'referrer' | 'country' | 'device' | 'locale' | 'event';

const kstDay = (iso: string) => new Date(Date.parse(iso) + 9 * 3600_000).toISOString().slice(0, 10);

const keyOf = (r: VisitRow, dim: VisitDim): string => {
  if (dim === 'path') return r.path;
  if (dim === 'referrer') return r.referrer || '(direct)';
  if (dim === 'event') return r.event ?? '';
  return r[dim] ?? '?';
};

function group(rows: VisitRow[], key: (r: VisitRow) => string) {
  const m = new Map<string, { views: number; who: Set<string> }>();
  for (const r of rows) {
    const k = key(r);
    let g = m.get(k);
    if (!g) m.set(k, (g = { views: 0, who: new Set() }));
    g.views++;
    if (r.visitor) g.who.add(r.visitor);
  }
  return [...m].map(([k, g]) => ({ key: k, views: g.views, visitors: g.who.size }));
}

export const aggDaily = (rows: VisitRow[]) =>
  group(rows.filter((r) => r.kind === 'pv'), (r) => kstDay(r.created_at))
    .map(({ key, ...v }) => ({ day: key, ...v }))
    .sort((a, b) => a.day.localeCompare(b.day));

export const aggTop = (rows: VisitRow[], dim: VisitDim, lim: number) =>
  group(rows.filter((r) => r.kind === (dim === 'event' ? 'ev' : 'pv')), (r) => keyOf(r, dim))
    .sort((a, b) => b.views - a.views || a.key.localeCompare(b.key))
    .slice(0, lim);
