// 도장 계산기 탭 ↔ 주소(?tab=) — 서버(page.tsx)와 화면이 같이 쓴다
export type PaintTab = 'dew' | 'film' | 'coverage' | 'mix';

export const TAB_SLUGS: Record<PaintTab, string> = {
  dew: 'dew-point',
  film: 'film-thickness',
  coverage: 'coverage',
  mix: 'mixing-ratio',
};

export function tabFromSlug(slug: unknown): PaintTab {
  const hit = (Object.keys(TAB_SLUGS) as PaintTab[]).find(k => TAB_SLUGS[k] === slug);
  return hit ?? 'dew';
}
