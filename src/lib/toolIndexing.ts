// 도구 페이지 색인 규칙 — tools-registry.ts 의 koOnly / noindex 표시를 페이지 메타데이터로 바꾼다.
// 사이트맵(src/app/sitemap.ts)도 같은 표시를 따른다. 표시만 바꾸면 페이지·사이트맵이 함께 맞춰진다.
import type { Metadata } from 'next';
import { tools } from '@/lib/tools-registry';

const byHref = new Map(tools.map(t => [t.href, t]));

/** 이 도구 페이지를 검색에 내보내지 않을지 */
export function isNoindex(href: string, locale: string): boolean {
  const t = byHref.get(href);
  if (!t) return false;
  return !!t.noindex || (!!t.koOnly && locale !== 'ko');
}

/** generateMetadata 의 robots 값 (색인 대상이면 undefined) */
export function robotsFor(href: string, locale: string): Metadata['robots'] {
  return isNoindex(href, locale) ? { index: false, follow: true } : undefined;
}

/** hreflang 목록: 한국어 전용 도구는 영문 주소를 빼고 한국어만 남긴다 */
export function languagesFor(href: string, base = 'https://www.theutilhub.com'): Record<string, string> {
  const t = byHref.get(href);
  const ko = `${base}/ko${href}`;
  return t?.koOnly ? { ko, 'x-default': ko } : { ko, en: `${base}/en${href}`, 'x-default': ko };
}
