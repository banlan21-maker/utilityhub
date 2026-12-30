import type { Metadata } from 'next';
import { Dumbbell } from 'lucide-react';
import GymPlateCalcClient from './GymPlateCalcClient';
import GymReference from './GymReference';
import ToolHeader from '@/app/components/ToolHeader';
import SeoSection from '@/app/components/SeoSection';
import { SEO } from './seo-content';

const BASE = 'https://www.theutilhub.com';
const PATH = '/utilities/lifestyle/gym-plate-calc';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const isKo = locale === 'ko';
  const title = isKo
    ? '1RM 계산기 — 강도별 훈련 무게표·바벨 원판 조합 | Utility Hub'
    : '1RM Calculator & Barbell Plate Calculator (lb, kg) | Utility Hub';
  const description = isKo
    ? '든 무게와 반복 횟수로 1RM을 계산하고, 50~100% 훈련 무게와 반복 횟수별 무게를 표로 보여 줍니다. 계산식 4개 비교, 20·15·10kg 바와 직접 입력, 가진 원판만으로 맞추기, kg·lb 전환까지 무료입니다.'
    : 'Estimate your one-rep max with four formulas, get a % of 1RM chart, and see which plates to load on each side. Works in lb or kg with 45 and 35 lb bars, custom bars, and only the plates you own.';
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

export default async function GymPlateCalcPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const isKo = locale === 'ko';
  const softwareSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: isKo ? '1RM·바벨 원판 계산기' : '1RM & Barbell Plate Calculator',
    operatingSystem: 'Web Browser',
    applicationCategory: 'UtilitiesApplication',
    offers: { '@type': 'Offer', price: '0', priceCurrency: isKo ? 'KRW' : 'USD' },
    url: `${BASE}/${locale}${PATH}`,
    inLanguage: locale,
    description: isKo
      ? '든 무게와 반복 횟수로 1RM과 강도별 훈련 무게를 계산하고, 바와 가진 원판에 맞는 조합을 보여 주는 무료 도구입니다.'
      : 'Free tool that estimates your one-rep max, lists training weights by percentage, and shows which plates to load from the ones you have.',
  };
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: locale,
    mainEntity: SEO.ko.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }} />
      {/* 영문 FAQPage는 화면의 영어 FAQ와 같도록 SeoSection이 내보낸다 */}
      {isKo && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />}
      <GymPlateCalcClient
        header={<ToolHeader icon={<Dumbbell />} title={isKo ? '1RM·바벨 원판 계산기' : '1RM & Barbell Plate Calculator'} subtitle={isKo
          ? '최대 중량(1RM)과 강도별 훈련 무게를 구하고, 가진 원판으로 어떻게 끼울지 바로 봅니다.'
          : 'Estimate your one-rep max, get training weights by percentage, and see which plates go on each side.'} />}
        seo={<><GymReference locale={locale} /><SeoSection ko={SEO.ko} en={SEO.en} /></>} />
    </>
  );
}
