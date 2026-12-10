import type { Metadata } from 'next';
import { Spline } from 'lucide-react';
import ConduitBendClient from './ConduitBendClient';
import ToolHeader from '@/app/components/ToolHeader';
import ConduitReference from './ConduitReference';
import SeoSection from '@/app/components/SeoSection';
import { SEO } from './seo-content';

const BASE = 'https://www.theutilhub.com';
const PATH = '/utilities/utility/conduit-bend-calc';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const isKo = locale === 'ko';
  const title = isKo
    ? '전선관 벤딩 계산기 — 오프셋 배수·줄어듦·3점 새들·90° 공제값 | Utility Hub'
    : 'Conduit Bending Calculator — Offset, Saddle & 90° Stub Marks (EMT) | Utility Hub';
  const description = isKo
    ? 'EMT·후강 전선관을 손 벤더로 구부릴 때 관 끝에서 표시할 위치를 계산합니다. 오프셋 배수와 줄어듦, 롤링 오프셋, 3점·4점 새들, 90° 세우기 공제값과 백투백까지 그림과 작업 순서로 보여 줍니다.'
    : 'Where to mark EMT for offsets, rolling offsets, 3- and 4-point saddles and 90° stubs. Bender multipliers and shrink (10°–60°), Klein saddle chart, take-up by size, in 1/16″ fractions or mm, with drawings and step-by-step bends.';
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

export default async function ConduitBendPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const isKo = locale === 'ko';
  const text = isKo ? SEO.ko : SEO.en;
  const softwareSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: isKo ? '전선관 벤딩 계산기' : 'Conduit Bending Calculator',
    operatingSystem: 'Web Browser',
    applicationCategory: 'UtilitiesApplication',
    offers: { '@type': 'Offer', price: '0', priceCurrency: isKo ? 'KRW' : 'USD' },
    url: `${BASE}/${locale}${PATH}`,
    inLanguage: locale,
    description: isKo
      ? '전선관 오프셋·롤링 오프셋·3점/4점 새들·90° 세우기의 표시 위치와 줄어듦을 계산하는 무료 현장 도구입니다.'
      : 'Free field tool that lays out conduit offsets, rolling offsets, 3- and 4-point saddles and 90° stubs with shrink and take-up.',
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
      <ConduitBendClient
        header={<ToolHeader icon={<Spline />} title={isKo ? '전선관 벤딩 계산기' : 'Conduit Bending Calculator'} subtitle={isKo
          ? '오프셋·3점 새들·4점 새들·90° 세우기 — 관 끝에서 어디에 표시하고 벤더 어느 표시에 맞출지 바로 알려 줍니다.'
          : 'Offsets, 3- and 4-point saddles and 90° stubs — exactly where to mark the conduit and which bender mark to line up with.'} />}
        seo={<><ConduitReference locale={locale} /><SeoSection ko={SEO.ko} en={SEO.en} /></>} />
    </>
  );
}
