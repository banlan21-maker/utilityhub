import type { Metadata } from 'next';
import ColorCoordinatorClient from './ColorCoordinatorClient';
import ToolJsonLd from '@/app/components/ToolJsonLd';
import { SEO_KO } from './content';
import SeoSection from '@/app/components/SeoSection';
import { SEO_EN } from './content';
import OutfitReference from './OutfitReference';

const BASE = 'https://www.theutilhub.com';
const PATH = '/utilities/lifestyle/color-coordinator';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isKo = locale === 'ko';
  const title = isKo
    ? '코디 색상 추천 — 옷 색 조합·퍼스널 컬러 3D 마네킹 | Utility Hub'
    : 'Outfit Color Coordinator – Matching Colors on a 3D Mannequin | Utility Hub';
  const description = isKo
    ? '가진 옷 색을 고르면 어울리는 상의·하의·신발 색을 최대 12가지 조합으로 추천하고, 돌려 보는 3D 마네킹에 입혀 줍니다. 봄웜·여름쿨·가을웜·겨울쿨 퍼스널 컬러와 조합 점검, 이미지 저장까지 무료.'
    : 'Pick the color of one piece you own and get up to 12 matching outfits on a 3D mannequin you can turn. Includes color charts by top and pants, seasonal personal color palettes and a harmony check. Free, no sign-up.';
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

const softwareSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: '코디 색상 추천',
  alternateName: 'Outfit Color Coordinator',
  operatingSystem: 'Web Browser',
  applicationCategory: 'LifestyleApplication',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
  url: `${BASE}/ko${PATH}`,
  description: '가진 옷 색에 어울리는 조합을 추천하고 돌려 보는 3D 마네킹에 입혀 주는 무료 코디 도구. 퍼스널 컬러 4계절 팔레트와 조합 점검 포함',
};

// 화면의 한국어 FAQ와 같은 내용
const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: SEO_KO.faqs.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
};

export default async function ColorCoordinatorPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <>
      {locale === 'ko' ? (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }} />
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
        </>
      ) : (
        <ToolJsonLd href={PATH} />
      )}
      <ColorCoordinatorClient seo={<><OutfitReference locale={locale} /><SeoSection ko={SEO_KO} en={SEO_EN} /></>} />
    </>
  );
}
