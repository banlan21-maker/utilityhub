import type { Metadata } from 'next';
import PaintCalcClient from './PaintCalcClient';
import PaintReference from './PaintReference';
import SeoSection from '@/app/components/SeoSection';
import { SEO } from './seo-content';
import { tabFromSlug } from './tabs';

const BASE = 'https://www.theutilhub.com';
const PATH = '/utilities/utility/paint-calc';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const isKo = locale === 'ko';
  const title = isKo
    ? '도장 계산기 — 이슬점 판정·도막두께(DFT/WFT)·도료 소요량·혼합비 | Utility Hub'
    : 'Paint Calculator: Dew Point, DFT/WFT, Coverage & Mixing | Utility Hub';
  const description = isKo
    ? '도장 전 기온·습도·표면온도로 이슬점과 도장 가능 여부를 판정하고, 고형분으로 WFT·DFT를 환산하고, 면적으로 도료 소요량·통 수와 2액형 주제·경화제 양을 계산합니다.'
    : 'Check the dew point and whether you can paint, convert WFT and DFT with volume solids, and work out paint coverage, gallons and two-part base and hardener amounts.';
  // ?tab= 이 붙어도 대표 주소는 하나
  const canonical = `${BASE}/${locale}${PATH}`;
  return {
    title,
    description,
    alternates: {
      canonical,
      languages: { ko: `${BASE}/ko${PATH}`, en: `${BASE}/en${PATH}`, 'x-default': `${BASE}/ko${PATH}` },
    },
    openGraph: { title, description, url: canonical, siteName: 'Utility Hub', locale: isKo ? 'ko_KR' : 'en_US', type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function PaintCalcPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const initialTab = tabFromSlug(one(sp.tab));
  // 금속 중량 계산기에서 넘겨받은 도장 면적 (㎡)
  const areaRaw = Number(one(sp.area));
  const initialArea = Number.isFinite(areaRaw) && areaRaw > 0 && areaRaw < 1e7 ? Math.round(areaRaw * 100) / 100 : null;

  const isKo = locale === 'ko';
  const text = isKo ? SEO.ko : SEO.en;
  const softwareSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: isKo ? '도장 계산기' : 'Paint Calculator',
    operatingSystem: 'Web Browser',
    applicationCategory: 'UtilitiesApplication',
    offers: { '@type': 'Offer', price: '0', priceCurrency: isKo ? 'KRW' : 'USD' },
    url: `${BASE}/${locale}${PATH}`,
    inLanguage: locale,
    description: isKo
      ? '이슬점 도장 판정, 도막 두께 WFT·DFT 환산, 도료 소요량과 통 수, 2액형 혼합비를 계산하는 무료 현장 도구입니다.'
      : 'Free field tool for dew point checks, WFT/DFT conversion, paint coverage and can counts, and two-part mixing ratios.',
  };
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: locale,
    mainEntity: text.faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }} />
      {/* 영문 FAQPage는 화면의 영어 FAQ와 같도록 SeoSection이 내보낸다 */}
      {isKo && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />}
      <PaintCalcClient
        initialTab={initialTab}
        initialArea={initialArea}
        seo={<><PaintReference locale={locale} /><SeoSection ko={SEO.ko} en={SEO.en} /></>}
      />
    </>
  );
}
