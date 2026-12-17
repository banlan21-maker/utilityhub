import type { Metadata } from 'next';
import CableTrayCalcClient from './CableTrayCalcClient';
import SeoSection from '@/app/components/SeoSection';
import { SEO } from './seo-content';
import TrayReference from './TrayReference';

const BASE = 'https://www.theutilhub.com';
const PATH = '/utilities/utility/cable-tray-calc';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isKo = locale === 'ko';
  const title = isKo
    ? '케이블 트레이 경사·오프셋 가공 계산기 (V-컷·3D 도면) | Utility Hub'
    : 'Cable Tray Bend & Offset Calculator — V-Cut Chart, Rise, 3D | Utility Hub';
  const description = isKo
    ? '케이블 트레이 오르막·내리막·오프셋 구간의 V-컷과 일자 절개 치수, 마킹 간격, 지지점 위치를 계산하고 3D로 접히는 모습을 보여줍니다. 30·45·60° 프리셋과 실측 입력, 한 번 꺾기 치수 지원.'
    : 'Field-bend cable tray rises, drops and offsets: V-cut and slit sizes for both bends, marking distance, support positions and a 3D fold preview, plus a bend chart in inches, offset multipliers and single-bend dimensions.';
  const canonical = `${BASE}/${locale}${PATH}`;

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        ko: `${BASE}/ko${PATH}`,
        en: `${BASE}/en${PATH}`,
        'x-default': `${BASE}/ko${PATH}`,
      },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: 'Utility Hub',
      locale: isKo ? 'ko_KR' : 'en_US',
      type: 'website',
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

const SCHEMA_TEXT = {
  ko: {
    name: '케이블 트레이 경사·오프셋 가공 계산기',
    description: '케이블 트레이 오르막·내리막·오프셋 구간의 V-컷·일자 절개 치수, 마킹 간격, 지지점 위치를 계산하고 3D 형상으로 보여주는 전기공사 현장용 무료 도구입니다.',
  },
  en: {
    name: 'Cable Tray Slope & Offset Fabrication Calculator',
    description: 'Free field tool for electricians: V-cut and slit dimensions for cable tray rises, drops and offsets, marking distance, support positions and a 3D fold preview.',
  },
} as const;

export default async function CableTrayCalcPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const text = locale === 'ko' ? SCHEMA_TEXT.ko : SCHEMA_TEXT.en;

  const softwareSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: text.name,
    operatingSystem: 'Web Browser',
    applicationCategory: 'UtilitiesApplication',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
    url: `${BASE}/${locale}${PATH}`,
    inLanguage: locale,
    description: text.description,
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: locale,
    mainEntity: (locale === 'ko' ? SEO.ko : SEO.en).faqs.map(f => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <CableTrayCalcClient seo={<><TrayReference locale={locale} /><SeoSection ko={SEO.ko} en={SEO.en} faqSchema={false} /></>} />
    </>
  );
}
