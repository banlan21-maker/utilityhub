'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocale } from 'next-intl';
import NavigationActions from '@/app/components/NavigationActions';
import ToolHeader from '@/app/components/ToolHeader';
import RelatedTools from '@/app/components/RelatedTools';
import ShareBar from '@/app/components/ShareBar';
import s from './frc.module.css';
import { ui } from '@/app/components/ui';
import { US_TAX, calcRate, currentRateYear, type RateCountry } from '@/lib/freelanceRate';
import { regionalRates } from '@/lib/freelanceTax';

// ── Types ──
type Country = RateCountry;
interface CostItem { id: string; name: string; amount: number; }

// 세금 추정과 단가 계산은 src/lib/freelanceRate.ts (연도별 기준값 포함)

// ── Helpers ──
const LS_KEY = 'frc-state-v1';
/** 항목 하나에 넣을 수 있는 최대 금액 */
const MAX_AMOUNT = 1_000_000_000_000;
const fmt = (n: number, currency: string) =>
  currency === 'KRW'
    ? `₩${Math.round(n).toLocaleString('ko-KR')}`
    : `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ── Animated Counter Hook ──
function useCountUp(target: number, duration = 600) {
  const [display, setDisplay] = useState(target);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const fromRef = useRef<number>(target);

  useEffect(() => {
    fromRef.current = display;
    startRef.current = 0;
    cancelAnimationFrame(rafRef.current);
    const from = fromRef.current;
    const animate = (ts: number) => {
      if (!startRef.current) startRef.current = ts;
      const p = Math.min((ts - startRef.current) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (target - from) * ease);
      if (p < 1) rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return display;
}

// ── Preset costs ──
const PRESETS_KR = [
  { name: '월세', nameEn: 'Rent', amount: 500000 },
  { name: 'S/W 구독', nameEn: 'Software', amount: 50000 },
  { name: '통신비', nameEn: 'Phone/Internet', amount: 80000 },
  { name: '식비', nameEn: 'Food', amount: 400000 },
  { name: '보험료', nameEn: 'Insurance', amount: 150000 },
];
const PRESETS_US = [
  { name: 'Rent', nameEn: 'Rent', amount: 1500 },
  { name: 'Software', nameEn: 'Software', amount: 100 },
  { name: 'Phone/Internet', nameEn: 'Phone/Internet', amount: 100 },
  { name: 'Food', nameEn: 'Food', amount: 600 },
  { name: 'Insurance', nameEn: 'Insurance', amount: 300 },
];

// ── Main Component ──
export default function FreelanceRateCalculatorClient({ initialYears }: { initialYears: Record<Country, number> }) {
  const locale = useLocale();
  const isKo = locale === 'ko';

  const [country, setCountry] = useState<Country>(isKo ? 'KR' : 'US');
  const [netIncome, setNetIncome] = useState(isKo ? 3000000 : 5000);
  const [monthlyHours, setMonthlyHours] = useState(160);
  const [efficiency, setEfficiency] = useState(80);
  const [costs, setCosts] = useState<CostItem[]>([]);
  const [newCostName, setNewCostName] = useState('');
  const [newCostAmt, setNewCostAmt] = useState('');
  const [isClient, setIsClient] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);

  const currency = country === 'KR' ? 'KRW' : 'USD';
  const presets = country === 'KR' ? PRESETS_KR : PRESETS_US;

  // 국가 탭마다 목표 수입·고정지출을 따로 기억한다 (원화 금액이 달러로 그대로 넘어가지 않게)
  const perCountryRef = useRef<Record<Country, { netIncome: number; costs: CostItem[] }>>({
    KR: { netIncome: 3000000, costs: [] },
    US: { netIncome: 5000, costs: [] },
  });
  const switchCountry = (next: Country) => {
    if (next === country) return;
    perCountryRef.current[country] = { netIncome, costs };
    const saved = perCountryRef.current[next];
    setCountry(next);
    setNetIncome(saved.netIncome);
    setCosts(saved.costs);
  };

  // 해가 바뀐 뒤 캐시된 화면을 열었을 때: 올해 기준값으로 맞춘다
  const [years, setYears] = useState(initialYears);
  useEffect(() => {
    const now = { KR: currentRateYear('KR'), US: currentRateYear('US') };
    void Promise.resolve().then(() => setYears((y) => (y.KR === now.KR && y.US === now.US ? y : now)));
  }, []);
  const healthPct = `${Number((regionalRates(years.KR).health * 100).toFixed(2))}%`;
  const usd = (n: number) => `$${n.toLocaleString('en-US')}`;
  const { deduction: std, ssWageBase } = US_TAX[years.US];

  // ── Load from localStorage ──
  useEffect(() => {
    setIsClient(true);
    try {
      const saved = localStorage.getItem(LS_KEY);
      if (saved) {
        const d = JSON.parse(saved);
        // 저장값이 깨졌거나 옛 형식이어도 화면이 멈추지 않게 하나씩 확인하고 쓴다
        const num = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && v >= min && v <= max;
        if (d.country === 'KR' || d.country === 'US') setCountry(d.country);
        if (num(d.netIncome, 1, MAX_AMOUNT)) setNetIncome(d.netIncome);
        if (num(d.monthlyHours, 1, 744)) setMonthlyHours(d.monthlyHours);
        if (num(d.efficiency, 1, 100)) setEfficiency(d.efficiency);
        if (Array.isArray(d.costs)) {
          setCosts(d.costs.filter((c: Partial<CostItem> | null) => !!c && typeof c.id === 'string' && typeof c.name === 'string' && num(c.amount, 0, MAX_AMOUNT)));
        }
      }
    } catch { /* ignore */ }
  }, []);

  // ── Save to localStorage ──
  useEffect(() => {
    if (!isClient) return;
    localStorage.setItem(LS_KEY, JSON.stringify({ country, netIncome, monthlyHours, efficiency, costs }));
  }, [country, netIncome, monthlyHours, efficiency, costs, isClient]);

  // ── Calculation ──
  const totalFixedCosts = costs.reduce((sum, c) => sum + c.amount, 0);

  const result = calcRate({ country, year: years[country], netIncome, fixedCosts: totalFixedCosts, monthlyHours, efficiency });
  const { buffer, total: totalNeeded, hourly: hourlyRate } = result;
  const taxAmount = result.tax.total;
  const billableHours = Number((monthlyHours * efficiency / 100).toFixed(1));

  // ── Animated display values ──
  const animHourly = useCountUp(hourlyRate, 700);
  const animTotal = useCountUp(totalNeeded, 600);

  // ── Cost actions ──
  const addPreset = useCallback((preset: { name: string; amount: number }) => {
    setCosts(prev => [...prev, { id: Date.now().toString(), name: preset.name, amount: preset.amount }]);
  }, []);

  const addCost = () => {
    const amt = parseFloat(newCostAmt.replace(/,/g, ''));
    if (!newCostName.trim() || isNaN(amt) || amt <= 0 || amt > MAX_AMOUNT) return;
    setCosts(prev => [...prev, { id: Date.now().toString(), name: newCostName.trim(), amount: amt }]);
    setNewCostName('');
    setNewCostAmt('');
  };

  const deleteCost = (id: string) => setCosts(prev => prev.filter(c => c.id !== id));

  // ── Export ──
  const handleExport = async () => {
    if (!receiptRef.current) return;
    try {
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(receiptRef.current, { scale: 2, useCORS: true, backgroundColor: '#fff' });
      const link = document.createElement('a');
      link.download = `theutilhub-rate-summary-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (e) {
      console.error('Export failed', e);
    }
  };

  const netSliderMax = country === 'KR' ? 20000000 : 20000;
  const netSliderStep = country === 'KR' ? 100000 : 100;
  const hoursMax = 300;


  // 영수증 날짜는 브라우저에서만 계산 (서버는 UTC라 오전 9시 전엔 날짜가 달라 하이드레이션 오류)
  const [dateStr, setDateStr] = useState('');
  useEffect(() => {
    setDateStr(new Date().toLocaleDateString(isKo ? 'ko-KR' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' }));
  }, [isKo]);

  return (
    <div className={s.frc_wrap}>
      <NavigationActions />

      {/* ── Header ── */}
      <ToolHeader
        icon="⚡"
        title={<>
          {isKo ? '프리랜서 적정 단가 계산기' : 'Freelance Rate Calculator'}
          <br /><span>{isKo ? '국제 표준 산정 시스템' : 'Global Standard System'}</span>
        </>}
        subtitle={isKo
          ? '세금·고정지출·효율을 반영한 나만의 시간당 단가를 계산하세요'
          : 'Calculate your true hourly rate with taxes, fixed costs & efficiency'}
      >
        <div className={s.frc_badge}>⚡ Global Freelance Rate Calculator</div>
      </ToolHeader>

      {/* ── Country Tabs ── */}
      <div className={s.frc_country_tabs}>
        {(['KR', 'US'] as Country[]).map(c => (
          <button
            key={c}
            className={`${s.frc_ctab} ${country === c ? s.frc_ctab_active : ''}`}
            onClick={() => switchCountry(c)}
          >
            {c === 'KR' ? (isKo ? '🇰🇷 대한민국 (KRW)' : '🇰🇷 South Korea (KRW)') : '🇺🇸 United States (USD)'}
          </button>
        ))}
      </div>

      {/* ── Net Income Slider ── */}
      <div className={s.frc_card}>
        <p className={s.frc_card_title}>💰 {isKo ? '목표 월 순수익' : 'Monthly Net Income Goal'}</p>
        <div className={s.frc_slider_label}>
          <span className={s.frc_slider_name}>{isKo ? '세후 실수령 목표액' : 'After-tax take-home target'}</span>
          <span className={s.frc_slider_value}>
            {country === 'KR'
              ? `₩${Math.round(netIncome).toLocaleString()}`
              : `$${netIncome.toLocaleString('en-US')}`}
          </span>
        </div>
        <input
          type="range"
          className={s.frc_slider}
          min={country === 'KR' ? 500000 : 500}
          max={netSliderMax}
          step={netSliderStep}
          value={netIncome}
          onChange={e => setNetIncome(Number(e.target.value))}
        />
        <div className={s.frc_slider_range}>
          <span>{country === 'KR' ? '₩500,000' : '$500'}</span>
          <span>{country === 'KR' ? '₩20,000,000' : '$20,000'}</span>
        </div>
      </div>

      {/* ── Fixed Cost Manager ── */}
      <div className={s.frc_card}>
        <p className={s.frc_card_title}>📋 {isKo ? '월 고정지출 관리' : 'Monthly Fixed Costs'}</p>
        <div className={s.frc_preset_row}>
          {presets.map(p => (
            <button key={p.name} className={s.frc_preset_btn} onClick={() => addPreset({ name: isKo ? p.name : p.nameEn, amount: p.amount })}>
              + {isKo ? p.name : p.nameEn}
            </button>
          ))}
        </div>
        <div className={s.frc_cost_add_row}>
          <input
            type="text"
            className={s.frc_cost_input}
            placeholder={isKo ? '항목명 (예: 교통비)' : 'Item name (e.g., Transport)'}
            value={newCostName}
            onChange={e => setNewCostName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && addCost()}
          />
          <input
            type="text"
            inputMode="numeric"
            className={`${s.frc_cost_input} ${s.frc_cost_input_amount}`}
            placeholder={country === 'KR' ? (isKo ? '금액 (₩)' : 'Amount (₩)') : 'Amount ($)'}
            value={newCostAmt}
            onChange={e => setNewCostAmt(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && addCost()}
          />
          <button className={s.frc_add_btn} onClick={addCost}>
            {isKo ? '+ 추가' : '+ Add'}
          </button>
        </div>

        {costs.length > 0 && (
          <div className={s.frc_cost_list}>
            {costs.map(c => (
              <div key={c.id} className={s.frc_cost_item}>
                <span className={s.frc_cost_item_name}>{c.name}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span className={s.frc_cost_item_amount}>{fmt(c.amount, currency)}</span>
                  <button className={s.frc_cost_del} onClick={() => deleteCost(c.id)}>✕</button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className={s.frc_cost_total_row}>
          <span className={s.frc_cost_total_label}>{isKo ? '월 고정지출 합계' : 'Total Fixed Costs'}</span>
          <span className={s.frc_cost_total_amt}>{fmt(totalFixedCosts, currency)}</span>
        </div>
      </div>

      {/* ── Work Hours & Efficiency ── */}
      <div className={s.frc_card}>
        <p className={s.frc_card_title}>⏱️ {isKo ? '근무 시간 & 효율' : 'Work Hours & Efficiency'}</p>

        <div className={s.frc_slider_label}>
          <span className={s.frc_slider_name}>{isKo ? '월 총 근무 시간' : 'Monthly Work Hours'}</span>
          <span className={s.frc_slider_value}>{monthlyHours}h</span>
        </div>
        <input
          type="range"
          className={s.frc_slider}
          min={20} max={hoursMax} step={5}
          value={monthlyHours}
          onChange={e => setMonthlyHours(Number(e.target.value))}
        />
        <div className={s.frc_slider_range}>
          <span>20h</span><span>300h</span>
        </div>

        <div style={{ marginTop: '1.2rem' }}>
          <div className={s.frc_eff_row}>
            <span className={s.frc_slider_name}>{isKo ? '실 작업 효율' : 'Work Efficiency'}</span>
            <span className={s.frc_slider_value}>{efficiency}%</span>
          </div>
          <input
            type="range"
            className={s.frc_slider}
            min={10} max={100} step={5}
            value={efficiency}
            onChange={e => setEfficiency(Number(e.target.value))}
          />
          <div className={s.frc_slider_range}>
            <span>10%</span><span>100%</span>
          </div>
          <p className={s.frc_eff_tip}>
            {isKo
              ? `💡 실 작업 효율 ${efficiency}% → 유효 근무시간 ${billableHours}h/월. 미팅, 이동, 휴식 등 비청구 시간을 반영합니다.`
              : `💡 Efficiency ${efficiency}% → Billable hours: ${billableHours}h/mo. Accounts for meetings, travel, admin & breaks.`}
          </p>
        </div>
      </div>

      {/* ── Result Dashboard ── */}
      <div className={s.frc_result_wrap}>
        <div className={s.frc_result_card}>
          <p className={s.frc_result_label}>
            {isKo ? '시간당 적정 단가' : 'Recommended Hourly Rate'}
          </p>
          <div className={s.frc_result_rate}>
            {country === 'KR'
              ? `₩${Math.round(animHourly).toLocaleString()}`
              : `$${animHourly.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </div>
          <p className={s.frc_result_unit}>/ {isKo ? '시간' : 'hour'}</p>

          <div className={s.frc_breakdown_grid}>
            <div className={s.frc_breakdown_item}>
              <p className={s.frc_breakdown_item_label}>{isKo ? '월 목표 순수익' : 'Net Income Goal'}</p>
              <p className={s.frc_breakdown_item_val}>{fmt(netIncome, currency)}</p>
            </div>
            <div className={s.frc_breakdown_item}>
              <p className={s.frc_breakdown_item_label}>{isKo ? '월 고정지출' : 'Fixed Costs'}</p>
              <p className={s.frc_breakdown_item_val}>{fmt(totalFixedCosts, currency)}</p>
            </div>
            <div className={s.frc_breakdown_item}>
              <p className={s.frc_breakdown_item_label}>{isKo ? '세금 (추정)' : 'Taxes (est.)'}</p>
              <p className={s.frc_breakdown_item_val}>{fmt(taxAmount, currency)}</p>
            </div>
            <div className={s.frc_breakdown_item}>
              <p className={s.frc_breakdown_item_label}>{isKo ? '버퍼 10%' : 'Buffer 10%'}</p>
              <p className={s.frc_breakdown_item_val}>{fmt(buffer, currency)}</p>
            </div>
            <div className={s.frc_breakdown_item}>
              <p className={s.frc_breakdown_item_label}>{isKo ? '필요 월 총수입' : 'Monthly Gross Needed'}</p>
              <p className={s.frc_breakdown_item_val}>{fmt(animTotal, currency)}</p>
            </div>
            <div className={s.frc_breakdown_item}>
              <p className={s.frc_breakdown_item_label}>{isKo ? '유효 근무시간' : 'Billable Hours'}</p>
              <p className={s.frc_breakdown_item_val}>{billableHours}h</p>
            </div>
          </div>

          {/* 국가별 미반영 항목 안내 */}
          <p className={`${ui.notice} ${ui.amber}`} style={{ marginTop: '1.25rem' }}>
            {country === 'KR'
              ? (isKo
                  ? `⚠️ ${years.KR}년 지역가입자 건강보험료율 ${healthPct}를 월 금액에 단순 적용합니다. 장기요양보험료와 주택·토지 등 재산에 붙는 보험료, 국민연금은 빠져 있어 실제 부담은 더 클 수 있습니다. 산재·고용보험도 포함하지 않습니다.`
                  : `⚠️ Health insurance uses the ${years.KR} income-based rate of ${healthPct}, applied simply to the monthly amount. Long-term care, property-based premiums (homes, land) and national pension are not included, so the real burden can be higher. Industrial accident and employment insurance are not included either.`)
              : (isKo
                  ? `⚠️ ${years.US}년 Single filer 표준공제 ${usd(std.single)} 적용. 부부합산(${usd(std.joint)})·세대주(${usd(std.head)})는 별도이며, 주(State) 소득세는 미포함입니다(주마다 다르고 없는 주도 있음).`
                  : `⚠️ Applies the ${years.US} single-filer standard deduction (${usd(std.single)}). Married-filing-jointly (${usd(std.joint)}) & head-of-household (${usd(std.head)}) are separate. State income tax is NOT included (it varies by state; some have none).`)}
          </p>
        </div>
      </div>

      {/* ── Export Button ── */}
      <button className={s.frc_export_btn} onClick={handleExport}>
        📄 {isKo ? '단가 계산 결과 이미지로 저장' : 'Save Rate Summary as Image'}
      </button>

      {/* ── Receipt (off-screen capture target) ── */}
      <div ref={receiptRef} className={`${s.frc_receipt} light-island`}>
        <p className={s.frc_receipt_logo}>⚡ theutilhub</p>
        <p className={s.frc_receipt_cert}>
          {isKo ? '프리랜서 적정 단가 계산 결과' : 'Freelance Rate Summary'}
        </p>
        <hr className={s.frc_receipt_divider} />
        <div className={s.frc_receipt_row}>
          <span className={s.frc_receipt_key}>{isKo ? '국가' : 'Country'}</span>
          <span className={s.frc_receipt_val}>{country === 'KR' ? (isKo ? '🇰🇷 대한민국' : '🇰🇷 South Korea') : '🇺🇸 United States'}</span>
        </div>
        <div className={s.frc_receipt_row}>
          <span className={s.frc_receipt_key}>{isKo ? '목표 순수익' : 'Net Income'}</span>
          <span className={s.frc_receipt_val}>{fmt(netIncome, currency)}</span>
        </div>
        <div className={s.frc_receipt_row}>
          <span className={s.frc_receipt_key}>{isKo ? '고정지출' : 'Fixed Costs'}</span>
          <span className={s.frc_receipt_val}>{fmt(totalFixedCosts, currency)}</span>
        </div>
        <div className={s.frc_receipt_row}>
          <span className={s.frc_receipt_key}>{isKo ? '세금 (추정)' : 'Est. Taxes'}</span>
          <span className={s.frc_receipt_val}>{fmt(taxAmount, currency)}</span>
        </div>
        <div className={s.frc_receipt_row}>
          <span className={s.frc_receipt_key}>{isKo ? '버퍼 10%' : 'Buffer 10%'}</span>
          <span className={s.frc_receipt_val}>{fmt(buffer, currency)}</span>
        </div>
        <div className={s.frc_receipt_row}>
          <span className={s.frc_receipt_key}>{isKo ? '필요 월 총수입' : 'Monthly Gross Needed'}</span>
          <span className={s.frc_receipt_val}>{fmt(totalNeeded, currency)}</span>
        </div>
        <div className={s.frc_receipt_row}>
          <span className={s.frc_receipt_key}>{isKo ? '유효 근무시간' : 'Billable Hours'}</span>
          <span className={s.frc_receipt_val}>{billableHours}h / mo</span>
        </div>
        <hr className={s.frc_receipt_divider} />
        <p className={s.frc_receipt_big}>
          {country === 'KR'
            ? `₩${Math.round(hourlyRate).toLocaleString()} / hr`
            : `$${hourlyRate.toFixed(2)} / hr`}
        </p>
        <p className={s.frc_receipt_footer}>
          {dateStr} · theutilhub.com<br />
          {isKo
            ? '이 계산 결과는 참고용이며 실제 세금과 다를 수 있습니다.'
            : 'This summary is for reference only. Actual taxes may vary.'}
        </p>
      </div>

      {/* ── SEO Section ── */}
      <section className={s.frc_seo}>
        <h2>{isKo ? '📌 프리랜서 단가, 어떻게 정해야 할까?' : '📌 How to Set Your Freelance Rate'}</h2>
        <p>
          {isKo
            ? '많은 프리랜서가 "시장 시세"를 기준으로 단가를 정하지만, 이는 당신의 실제 생활비·세금·고정지출을 전혀 반영하지 않습니다. 진정한 적정 단가는 역산(逆算) 방식으로 계산해야 합니다. 실수령하고 싶은 금액에 고정지출을 더하고, 세금을 내고도 그만큼 남는 월수입을 찾습니다. 여기에 여유분 10%를 얹어 실제로 돈을 받는 시간으로 나눈 것이 권장 단가입니다. 세금은 여유분을 얹기 전 월수입으로 계산합니다. 이 계산기는 한국과 미국의 세금 체계를 모두 반영하여 정밀한 단가 산정을 도와드립니다.'
            : 'Many freelancers price themselves by market rates, ignoring their actual living costs, taxes, and overhead. The right approach is reverse-engineering: start from your desired take-home plus fixed costs, find the monthly income that still leaves that amount after tax, add a 10% buffer, and divide by the hours you can actually bill. The result is your recommended rate. Taxes are worked out on the income before the buffer.'}
        </p>

        <h2>{isKo ? '🌏 국가별 세금 구조 비교' : '🌏 Tax Structures: KR vs US'}</h2>
        <ul>
          {isKo ? (
            <>
              <li><strong>한국:</strong> 6~45% 누진소득세 + 지방소득세 10% + 지역가입자 건강보험료({years.KR}년 보험료율 {healthPct} 단순 적용). ⚠️ 실제 지역건강보험은 소득에 주택·토지 등 재산분이 더해지고 장기요양보험료도 붙어 부담이 더 클 수 있습니다. 국민연금·산재·고용보험은 포함하지 않습니다.</li>
              <li><strong>미국:</strong> 자영업세(SE Tax) 15.3% (소득의 92.35% 기준, 이 중 12.4%는 {years.US}년 {usd(ssWageBase)}까지만) + 연방소득세 10~37% 누진. <strong>{years.US}년 Single filer 표준공제 {usd(std.single)} 자동 적용</strong>. 순이익의 92.35%가 $200,000를 넘으면 초과분에 메디케어 0.9%가 더 붙습니다. SE Tax의 50%는 소득공제(0.9%분 제외). ⚠️ 부부합산({usd(std.joint)}), 세대주({usd(std.head)}) 공제는 별도이며, 주(State) 소득세도 미포함입니다. 주마다 세율이 다르고 없는 주도 있습니다.</li>
            </>
          ) : (
            <>
              <li><strong>Korea:</strong> 6–45% progressive income tax + 10% local income tax + regional health insurance ({healthPct}, the {years.KR} income-based rate, applied simply). ⚠️ Actual regional premiums also include a property-based part (homes, land) and long-term care insurance, so the real burden can be higher.</li>
              <li><strong>United States:</strong> SE Tax 15.3% (on 92.35% of net SE income; the 12.4% Social Security part stops at {usd(ssWageBase)} in {years.US}) + Federal income tax 10–37% progressive. <strong>{years.US} single-filer standard deduction {usd(std.single)} applied automatically</strong>. An extra 0.9% Medicare tax applies to the part of that base above $200,000. 50% of SE Tax is deductible (not the 0.9%). ⚠️ Married-filing-jointly ({usd(std.joint)}) and head-of-household ({usd(std.head)}) deductions are separate; State income tax is NOT included; it varies by state and some states have none, so add it manually.</li>
            </>
          )}
        </ul>

        <h2>{isKo ? '📦 고정지출 관리의 중요성' : '📦 Why Fixed Costs Matter'}</h2>
        <p>
          {isKo
            ? '월세, 소프트웨어 구독, 통신비, 식비, 보험료 등 고정지출은 수입이 없는 달에도 반드시 지출됩니다. 프리랜서에게 이 비용들은 "사업 운영비"이며, 클라이언트 단가에 반드시 반영해야 합니다. 고정지출을 제외하고 단가를 산정하면, 실질적으로 손해를 보는 계약을 맺게 됩니다.'
            : 'Rent, software subscriptions, phone bills, food, and insurance are unavoidable monthly expenses — even in months with no income. For freelancers, these are business operating costs that must be factored into your rates. Ignoring fixed costs means your rate effectively forces you to subsidize your clients.'}
        </p>

        {/* FAQ·활용 사례·사용 방법은 page.tsx의 SeoSection에서 렌더한다 (seoContent.ts) */}
        <h2>{isKo ? '⚠️ 면책조항' : '⚠️ Disclaimer'}</h2>
        <p>
          {isKo
            ? '본 계산기는 정보 제공 목적으로만 사용되며, 세무·법률 조언을 구성하지 않습니다. 실제 세금은 개인 상황에 따라 크게 달라질 수 있습니다. 정확한 세금 계산은 반드시 공인 세무사 또는 회계사와 상담하시기 바랍니다.'
            : 'This calculator is for informational purposes only and does not constitute tax or legal advice. Actual tax obligations vary significantly based on individual circumstances. Always consult a qualified CPA or tax professional for accurate tax calculations.'}
        </p>
      </section>

      {/* 추천 도구 */}
      <ShareBar title={isKo ? '프리랜서 단가 계산기' : 'Freelance Rate Calculator'} description={isKo ? '세금을 내고도 목표 금액이 남는 시간당 단가를 계산해 보세요.' : 'Find the hourly rate that leaves your target income after tax.'} />
      <RelatedTools toolId="utilities/finance/freelance-rate-calculator" />
    </div>
  );
}
