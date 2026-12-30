import type { Metadata } from 'next';
import { Scissors } from 'lucide-react';
import CutListClient from './CutListClient';
import CutListReference from './CutListReference';
import ToolHeader from '@/app/components/ToolHeader';
import SeoSection from '@/app/components/SeoSection';
import { SEO } from './seo-content';

const BASE = 'https://www.theutilhub.com';
const PATH = '/utilities/utility/cut-list-optimizer';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const isKo = locale === 'ko';
  const title = isKo
    ? '형강 절단 배치 계산기 — H빔·앵글·각관 네스팅, 소요 본수·중량 PDF | Utility Hub'
    : 'Steel Cut List Optimizer — Bar Nesting, Stock Count & Weight (Free PDF) | Utility Hub';
  const description = isKo
    ? 'H빔·앵글·찬넬·각관·파이프·환봉을 몇 본 사서 어떻게 잘라야 덜 버리는지 계산합니다. 기성 길이와 주문 길이 비교, 본별 절단 배치 그림, 보유 잔재 먼저 쓰기, 사선 절단, 중량과 수율, PDF 절단 지시서와 엑셀까지 무료입니다.'
    : 'Enter part lengths and quantities to see how many bars to buy and how to cut each one. Works with W shapes, angle, channel, HSS, pipe and bar in feet-inches or mm, with kerf, remnants, miter cuts, weights, and free PDF and Excel cut lists.';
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

export default async function CutListPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const isKo = locale === 'ko';
  const softwareSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: isKo ? '형강 절단 배치 계산기' : 'Steel Cut List Optimizer',
    operatingSystem: 'Web Browser',
    applicationCategory: 'UtilitiesApplication',
    offers: { '@type': 'Offer', price: '0', priceCurrency: isKo ? 'KRW' : 'USD' },
    url: `${BASE}/${locale}${PATH}`,
    inLanguage: locale,
    description: isKo
      ? '형강·강관·환봉의 필요 본수, 본별 절단 배치, 원자재와 절단 후 중량을 계산해 PDF와 엑셀로 내려받는 무료 도구입니다.'
      : 'Free bar nesting tool that finds the number of stock lengths, the cut plan for each bar and the weights, with PDF and Excel export.',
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
      <CutListClient
        header={<ToolHeader icon={<Scissors />} title={isKo ? '형강 절단 배치 계산기' : 'Steel Cut List Optimizer'} subtitle={isKo
          ? 'H빔·앵글·각관·환봉 — 몇 본 사서 어떻게 잘라야 덜 버리는지, 중량까지 한 번에 계산합니다.'
          : 'Beams, angle, tube and bar — how many lengths to buy, how to cut each one, and what it all weighs.'} />}
        seo={<><CutListReference locale={locale} /><SeoSection ko={SEO.ko} en={SEO.en} /></>} />
    </>
  );
}
