import type { Metadata } from 'next';
import { BatteryCharging } from 'lucide-react';
import CampingPowerClient from './CampingPowerClient';
import ToolHeader from '@/app/components/ToolHeader';
import CampingReference from './CampingReference';
import SeoSection from '@/app/components/SeoSection';
import { SEO } from './seo-content';

const BASE = 'https://www.theutilhub.com';
const PATH = '/utilities/lifestyle/camping-power-calc';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const isKo = locale === 'ko';
  const title = isKo
    ? '캠핑 전력 계산기 — 보조배터리·파워뱅크·전기차 V2L 사용시간 계산 | Utility Hub'
    : 'Camping Power Calculator — Power Bank & Power Station Runtime | Utility Hub';
  const description = isKo
    ? '20000mAh 보조배터리로 전기장판 몇 시간? 배터리에 적힌 숫자만 넣으면 전기장판·캠핑 냉장고·랜턴 사용 시간을 바로 계산해요. mAh·Wh·W 차이와 제품별 소비전력 근거표까지.'
    : 'How long will your power bank or power station run a 12V fridge, electric blanket or lights? Enter the number on the label and get the runtime — mAh vs Wh explained, with sourced appliance watts.';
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

export default async function CampingPowerPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const isKo = locale === 'ko';
  const text = isKo ? SEO.ko : SEO.en;
  const softwareSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: isKo ? '캠핑 전력 계산기' : 'Camping Power Calculator',
    operatingSystem: 'Web Browser',
    applicationCategory: 'UtilitiesApplication',
    offers: { '@type': 'Offer', price: '0', priceCurrency: isKo ? 'KRW' : 'USD' },
    url: `${BASE}/${locale}${PATH}`,
    inLanguage: locale,
    description: isKo
      ? '보조배터리·파워뱅크·12V 배터리·전기차 V2L로 캠핑 전자제품을 몇 시간 쓸 수 있는지 계산하는 무료 도구입니다.'
      : 'Free tool that estimates how long a power bank, power station, 12 V battery or EV can run camping appliances.',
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
      <CampingPowerClient
        header={<ToolHeader icon={<BatteryCharging />} title={isKo ? '캠핑 전력 계산기' : 'Camping Power Calculator'} subtitle={isKo
          ? '보조배터리·파워뱅크·전기차로 전기장판, 냉장고 몇 시간 쓸까? 배터리에 적힌 숫자만 넣으세요.'
          : 'How long will your power bank, power station or EV run your camping gear? Just enter the number on the label.'} />}
        seo={<><CampingReference locale={locale} /><SeoSection ko={SEO.ko} en={SEO.en} /></>} />
    </>
  );
}
