'use client';

import { useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { Copy, Minus, Plus, Trash2, Search, HelpCircle } from 'lucide-react';
import NavigationActions from '@/app/components/NavigationActions';
import RelatedTools from '@/app/components/RelatedTools';
import ShareBar from '@/app/components/ShareBar';
import { ui } from '@/app/components/ui';
import {
  batteryWh, runtime, warnings, drawW, ampsToW, monthlyKwhToW,
  EFF, EFF_OPTIONS, USABLE, V2L_MAX_W, MAINS_V, ROUGH_SIZES, MAH_VOLTS,
  type BatteryUnit, type Chem, type Load, type Warning,
} from '@/lib/campingPower';
import { APPLIANCES, CATEGORIES, applianceW, type ApplianceCategory, type Port } from '@/lib/campingAppliances';
import BatteryLabel, { LABEL_KINDS, labelName, type LabelKind } from './BatteryLabels';
import s from './camping-power-calc.module.css';

// 계산 규칙과 숫자 근거는 src/lib/campingPower.ts · campingAppliances.ts. 여기는 입력·문구·결과 표시만.

type UnitPick = BatteryUnit | 'unknown';
type CustomUnit = 'W' | 'A' | 'kWh';
type Outlet = 'yes' | 'usb' | 'unknown';

interface Item {
  key: string;
  presetId?: string;
  name?: string;
  count: number;
  hoursText: string;
  minutes: boolean;
  port: Port;
  custom: { value: string; unit: CustomUnit; volts: number } | null;
  /** 가동률 직접 지정 (%) — 비우면 기본값 */
  dutyText: string;
}

const num = (t: string) => {
  const v = t.trim().replace(/,/g, '');
  return /^\d*\.?\d+$/.test(v) ? Number(v) : NaN;
};
const BAR_TONES = ['violet', 'blue', 'green', 'amber', 'pink', 'sky', 'orange', 'red'] as const;

export default function CampingPowerClient({ header, seo }: { header?: React.ReactNode; seo?: React.ReactNode }) {
  const locale = useLocale();
  const ko = locale === 'ko';
  const L = (k: string, e: string) => (ko ? k : e);
  const loc = ko ? 'ko' : 'en';
  const nf = (n: number, d = 0) => n.toLocaleString(ko ? 'ko-KR' : 'en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });

  // ── 1단계: 배터리 ──
  const [capText, setCapText] = useState('');
  const [unit, setUnit] = useState<UnitPick | null>(null);
  const [mahV, setMahV] = useState<number>(3.7);
  const [ahV, setAhV] = useState('12');
  const [chem, setChem] = useState<Chem>('unknown');
  const [isEv, setIsEv] = useState<boolean | null>(null);
  const [nowPct, setNowPct] = useState('80');
  const [keepPct, setKeepPct] = useState('30');
  const [wAsWh, setWAsWh] = useState(false);
  const [rough, setRough] = useState<number | null>(null);
  const [outlet, setOutlet] = useState<Outlet>('unknown');
  const [maxOutText, setMaxOutText] = useState('');
  const [eff, setEff] = useState<number>(EFF);
  const [labelKind, setLabelKind] = useState<LabelKind>('powerbank');
  const [showLabels, setShowLabels] = useState(false);
  const [notice, setNotice] = useState('');

  // ── 2단계: 전자제품 ──
  const [cat, setCat] = useState<ApplianceCategory>('heating');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [nName, setNName] = useState('');
  const [nValue, setNValue] = useState('');
  const [nUnit, setNUnit] = useState<CustomUnit>('W');
  const [nVolts, setNVolts] = useState<number>(MAINS_V[loc]);
  const [nPort, setNPort] = useState<Port>('ac');
  const [nHours, setNHours] = useState('2');
  const [copied, setCopied] = useState('');
  const seq = useRef(0);

  const presetOf = (it: Item) => APPLIANCES.find(a => a.id === it.presetId);
  const nameOf = (it: Item) => {
    const p = presetOf(it);
    return p ? (ko ? p.ko : p.en) : (it.name || L('내 제품', 'My device'));
  };

  // ── 배터리 계산 ──
  const capN = num(capText);
  const battery = useMemo(() => {
    if (unit === 'unknown') return rough ? batteryWh({ unit: 'Wh', value: rough }) : null;
    if (!unit) return null;
    if (unit === 'W' && !wAsWh) return null;
    if (unit === 'mAh') return batteryWh({ unit, value: capN, volts: mahV });
    if (unit === 'Ah') return batteryWh({ unit, value: capN, volts: num(ahV), chem });
    if (unit === 'kWh') return batteryWh({ unit, value: capN, ev: isEv ? { nowPct: num(nowPct), keepPct: num(keepPct) } : null });
    return batteryWh({ unit, value: capN });
  }, [unit, rough, wAsWh, capN, mahV, ahV, chem, isEv, nowPct, keepPct]);
  const batOk = battery?.ok ? battery : null;
  const isEvMode = unit === 'kWh' && isEv === true;

  // ── 제품 → 계산용 Load ──
  const itemLoad = (it: Item): (Load & { heating: boolean; mine: boolean }) | null => {
    const p = presetOf(it);
    let w = p ? applianceW(p, ko) : NaN;
    let duty = p ? p.duty : 1;
    let mine = false;
    if (it.custom) {
      const v = num(it.custom.value);
      if (Number.isFinite(v) && v > 0) {
        mine = true;
        if (it.custom.unit === 'W') w = v;
        else if (it.custom.unit === 'A') w = ampsToW(v, it.custom.volts);
        else { w = monthlyKwhToW(v); duty = 1; }
      }
    }
    const d = num(it.dutyText);
    if (Number.isFinite(d) && d >= 0 && d <= 100) duty = d / 100;
    const h = num(it.hoursText);
    const hours = Number.isFinite(h) ? (it.minutes ? h / 60 : h) : 0;
    if (!Number.isFinite(w) || w <= 0) return null;
    return { id: it.key, w, duty, count: it.count, hours: Math.min(hours, 24), port: it.port, surge: p?.surge ?? 1, heating: p?.category === 'heating', mine };
  };
  const loads = items.map(itemLoad).filter((l): l is NonNullable<ReturnType<typeof itemLoad>> => l !== null);
  const result = batOk ? runtime(batOk.usableWh, loads, eff) : null;

  const approx = (unit === 'unknown' && !!rough) || (unit === 'W' && wAsWh) || loads.some(l => !l.mine);
  const maxOutN = num(maxOutText);
  const warns: Warning[] = warnings({
    loads,
    usableWh: batOk ? batOk.usableWh : null,
    usbOnly: outlet === 'usb',
    maxOutW: Number.isFinite(maxOutN) ? maxOutN : null,
    chem: unit === 'Ah' ? chem : null,
    ev: isEvMode ? { keepPct: num(keepPct) } : null,
    v2lMaxW: V2L_MAX_W[loc],
  });
  const itemName = (id: string) => { const it = items.find(i => i.key === id); return it ? nameOf(it) : ''; };

  // ── 동작 ──
  const pickUnit = (u: UnitPick) => {
    setUnit(u); setWAsWh(false); setRough(null); setNotice('');
    if (u === 'unknown') setShowLabels(true);
  };
  const resetUnit = () => { setUnit(null); setWAsWh(false); setNotice(''); };
  const wasOutput = () => {
    setMaxOutText(capText); setCapText(''); setUnit(null); setWAsWh(false);
    setNotice(L('입력한 숫자를 "최대 출력(W)" 칸으로 옮겼어요. 이제 용량(Wh·mAh)을 넣어 주세요.', 'Moved that number to "Max output (W)". Now enter the capacity (Wh or mAh).'));
  };
  const togglePreset = (id: string) => {
    const has = items.find(i => i.presetId === id);
    if (has) { setItems(items.filter(i => i !== has)); return; }
    const p = APPLIANCES.find(a => a.id === id)!;
    const minutes = p.hours < 1;
    setItems([...items, {
      key: `${id}-${++seq.current}`, presetId: id, count: 1, port: p.port, custom: null, dutyText: '',
      minutes, hoursText: minutes ? String(Math.round(p.hours * 60)) : String(p.hours),
    }]);
  };
  const update = (key: string, patch: Partial<Item>) => setItems(items.map(i => (i.key === key ? { ...i, ...patch } : i)));
  const stepHours = (it: Item, dir: 1 | -1) => {
    const v = num(it.hoursText);
    const base = Number.isFinite(v) ? v : 0;
    const step = it.minutes ? 5 : 0.5;
    const max = it.minutes ? 600 : 24;
    update(it.key, { hoursText: String(Math.min(max, Math.max(0, Math.round((base + dir * step) * 10) / 10))) });
  };
  const addCustom = () => {
    const v = num(nValue);
    if (!Number.isFinite(v) || v <= 0) return;
    setItems([...items, {
      key: `custom-${++seq.current}`, name: nName.trim().slice(0, 30) || L('내 제품', 'My device'), count: 1, port: nPort,
      custom: { value: nValue, unit: nUnit, volts: nVolts }, dutyText: '', minutes: false, hoursText: nHours || '1',
    }]);
    setNName(''); setNValue(''); setAddOpen(false);
  };

  // ── 표시 ──
  const fmtDur = (h: number) => {
    if (!Number.isFinite(h)) return '—';
    const totalMin = Math.round(h * 60);
    const H = Math.floor(totalMin / 60), M = totalMin % 60;
    let t = H === 0 ? L(`${M}분`, `${M} min`) : M === 0 ? L(`${nf(H)}시간`, `${nf(H)} h`) : L(`${nf(H)}시간 ${M}분`, `${nf(H)} h ${M} min`);
    if (h >= 100) {
      const d = Math.floor(H / 24), hh = H % 24;
      t += L(` (약 ${nf(d)}일 ${hh}시간)`, ` (about ${nf(d)} days ${hh} h)`);
    }
    return t;
  };
  const dayPhrase = (d: number) => d < 1
    ? L('하루를 다 버티기 어려워요', 'won’t last a full day')
    : L(`${nf(Math.floor(d))}박은 버틸 수 있어요`, `enough for ${nf(Math.floor(d))} night${Math.floor(d) > 1 ? 's' : ''}`);
  const hoursLabel = (it: Item) => {
    const h = num(it.hoursText);
    return Number.isFinite(h) ? (it.minutes ? L(`${nf(h)}분`, `${nf(h)} min`) : L(`${nf(h, 1)}시간`, `${nf(h, 1)} h`)) : '-';
  };
  const portName = (p: Port) => ({ ac: L('콘센트', 'Outlet'), dc: L('12V 시거잭', '12V socket'), usb: 'USB' })[p];

  const warnText = (w: Warning) => {
    switch (w.code) {
      case 'no-ac': return L(`이 배터리에는 콘센트가 없어서 ${itemName(w.id)}은(는) 꽂을 수 없어요.`, `This battery has no wall outlet, so the ${itemName(w.id)} can’t plug in.`);
      case 'over-output': return L(`전부 동시에 켜면 ${nf(w.totalW)}W라 배터리 힘(${nf(w.maxW)}W)이 모자라 꺼질 수 있어요. 나눠서 쓰세요.`, `Everything on at once is ${nf(w.totalW)} W — more than the battery’s ${nf(w.maxW)} W output. Use them one at a time.`);
      case 'surge': return L(`${itemName(w.id)}은(는) 켜질 때 순간적으로 약 ${nf(w.peakW)}W가 필요해서(제조사 자료상 운전 전력의 약 3배) 안 켜질 수 있어요.`, `The ${itemName(w.id)} needs about ${nf(w.peakW)} W for a moment at start-up (about 3× running power), which can trip the battery.`);
      case 'big-load': return L(`${itemName(w.id)}은(는) 전기를 아주 많이 써요. 이 배터리로는 몇 분밖에 못 쓸 수 있어요.`, `The ${itemName(w.id)} draws a lot of power — this battery may only run it for a few minutes.`);
      case 'heater-tip': return L('히터는 배터리를 금방 써요. 전기장판·전기요가 훨씬 오래 가요.', 'Heaters drain batteries fast — a heated pad or blanket lasts far longer.');
      case 'lead-acid': return L('납산 배터리는 절반 넘게 쓰면 수명이 크게 줄어서 절반만 계산했어요.', 'Lead-acid batteries wear out fast below half charge, so only half the capacity is counted.');
      case 'ev-keep-low': return L('집에 돌아갈 전기가 부족할 수 있어요. 현대·기아 V2L은 20~80% 사이에서 멈출 %를 정해요.', 'You may not have enough left to drive home. Hyundai and Kia let you set the V2L cut-off between 20% and 80%.');
      case 'v2l-over': return L(`전부 동시에 켜면 ${nf(w.totalW)}W예요. 전기차 V2L은 보통 ${nf(w.maxW)}W 안팎까지라(현대·기아 3.6kW) 차량 사양을 확인하세요.`, `Everything on at once is ${nf(w.totalW)} W. EV V2L through a 120 V outlet tops out around ${nf(w.maxW)} W (Hyundai 1.9 kVA), so check your vehicle.`);
    }
  };

  const chip = <T extends string | number | boolean>(cur: T | null, val: T, set: (v: T) => void, label: React.ReactNode, sub?: string) => (
    <button key={String(val)} type="button" aria-pressed={cur === val} className={`${ui.chip} ${cur === val ? ui.chipActive : ''} ${sub ? s.chip_tall : ''}`} onClick={() => set(val)}>
      <span>{label}</span>{sub && <span className={s.chip_sub}>{sub}</span>}
    </button>
  );
  const stepper = (label: string, value: string, onMinus: () => void, onPlus: () => void, input: React.ReactNode) => (
    <div className={s.stepper} role="group" aria-label={label}>
      <button type="button" className={s.step_btn} onClick={onMinus} aria-label={L(`${label} 줄이기`, `Decrease ${label}`)}><Minus size={16} /></button>
      {input}
      <button type="button" className={s.step_btn} onClick={onPlus} aria-label={L(`${label} 늘리기`, `Increase ${label}`)}><Plus size={16} /></button>
      <span className={s.sr}>{value}</span>
    </div>
  );

  const unitButtons: { u: UnitPick; label: string; sub: string }[] = [
    { u: 'mAh', label: 'mAh', sub: L('예: 20000mAh', 'e.g. 20000mAh') },
    { u: 'Ah', label: 'Ah', sub: L('예: 100Ah', 'e.g. 100Ah') },
    { u: 'Wh', label: 'Wh', sub: L('예: 1024Wh', 'e.g. 1024Wh') },
    { u: 'kWh', label: 'kWh', sub: L('예: 전기차 77.4kWh', 'e.g. EV 77.4kWh') },
    { u: 'W', label: 'W', sub: L('예: 1800W', 'e.g. 1800W') },
    { u: 'unknown', label: L('잘 모르겠어요', 'Not sure'), sub: L('찾는 법 보기', 'Show me where') },
  ];

  const q = query.trim().toLowerCase();
  const shown = q
    ? APPLIANCES.filter(a => a.ko.toLowerCase().includes(q) || a.en.toLowerCase().includes(q))
    : APPLIANCES.filter(a => a.category === cat);

  // 계산 과정 (실제 숫자)
  const howLines: string[] = [];
  if (batOk && result) {
    const capLine = unit === 'mAh' ? `${nf(capN)}mAh × ${mahV}V ÷ 1000 = ${nf(batOk.rawWh, 1)}Wh`
      : unit === 'Ah' ? `${nf(capN)}Ah × ${nf(num(ahV), 1)}V = ${nf(batOk.rawWh)}Wh`
      : unit === 'kWh' ? `${nf(capN, 1)}kWh × 1000 = ${nf(batOk.rawWh)}Wh`
      : `${nf(batOk.rawWh)}Wh`;
    howLines.push(L(`① 배터리 용량: ${capLine}`, `① Battery capacity: ${capLine}`));
    howLines.push(batOk.ratio === 1
      ? L(`② 쓸 수 있는 양: ${nf(batOk.usableWh, 1)}Wh`, `② Usable: ${nf(batOk.usableWh, 1)} Wh`)
      : L(`② 쓸 수 있는 양: ${nf(batOk.rawWh)}Wh × ${nf(batOk.ratio * 100)}% = ${nf(batOk.usableWh)}Wh`, `② Usable: ${nf(batOk.rawWh)} Wh × ${nf(batOk.ratio * 100)}% = ${nf(batOk.usableWh)} Wh`));
    loads.forEach((l, i) => {
      const it = items.find(x => x.key === l.id)!;
      const parts = `${nf(l.w)}W${l.duty !== 1 ? ` × ${nf(l.duty * 100)}%` : ''}${l.count > 1 ? ` × ${l.count}` : ''}`;
      howLines.push(L(`${'③④⑤⑥⑦⑧⑨⑩'[Math.min(i, 7)]} ${nameOf(it)}: ${parts} ÷ 효율 ${eff} = 배터리에서 약 ${nf(drawW(l, eff), 1)}W씩 빠져나가요`,
        `${'③④⑤⑥⑦⑧⑨⑩'[Math.min(i, 7)]} ${nameOf(it)}: ${parts} ÷ efficiency ${eff} = about ${nf(drawW(l, eff), 1)} W from the battery`));
    });
    howLines.push(L(`→ 전부 같이 켜두면: ${nf(batOk.usableWh)}Wh ÷ ${nf(result.totalDrawW, 1)}W = ${fmtDur(result.hoursAll)}`, `→ All on together: ${nf(batOk.usableWh)} Wh ÷ ${nf(result.totalDrawW, 1)} W = ${fmtDur(result.hoursAll)}`));
    if (Number.isFinite(result.days)) howLines.push(L(`→ 하루 사용량 ${nf(result.dailyWh)}Wh로 나누면 ${nf(result.days, 1)}일`, `→ Daily use ${nf(result.dailyWh)} Wh, so ${nf(result.days, 1)} days`));
  }

  const copy = async () => {
    if (!batOk || !result) return;
    const lines = [
      L('[캠핑 전력 계산기]', '[Camping Power Calculator]'),
      L(`배터리: 쓸 수 있는 양 ${nf(batOk.usableWh)}Wh`, `Battery: ${nf(batOk.usableWh)} Wh usable`),
      ...items.map(it => { const l = loads.find(x => x.id === it.key); return l ? `- ${nameOf(it)}${it.count > 1 ? ` ×${it.count}` : ''} ${nf(l.w)}W · ${hoursLabel(it)}` : ''; }).filter(Boolean),
      L(`전부 같이 켜두면 약 ${fmtDur(result.hoursAll)}`, `All on together: about ${fmtDur(result.hoursAll)}`),
      ...(Number.isFinite(result.days) ? [L(`하루 사용 기준 약 ${nf(result.days, 1)}일 (${dayPhrase(result.days)})`, `Daily use: about ${nf(result.days, 1)} days (${dayPhrase(result.days)})`)] : []),
      ...(approx ? [L('※ 평균값으로 계산한 대략적인 결과', '※ Estimate based on typical values')] : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(L('복사했습니다', 'Copied'));
      setTimeout(() => setCopied(''), 1800);
    } catch { /* 권한 없음 */ }
  };

  const top = result ? result.shares.reduce((a, b) => (b.wh > a.wh ? b : a), result.shares[0]) : null;
  const titleStr = L('캠핑 전력 계산기', 'Camping Power Calculator');
  const descStr = L('보조배터리·파워뱅크·전기차로 전기장판, 냉장고 몇 시간 쓸까?', 'How long will your power bank, power station or EV run your camping gear?');

  return (
    <div className={s.container}>
      <NavigationActions />
      {header}

      {/* ── 1단계 ── */}
      <section className={`${ui.card} ${s.card}`}>
        <h2 className={ui.cardTitle}><span className={s.step_no}>1</span>{L('배터리에 적힌 숫자와 글자를 그대로 넣어 주세요', 'Enter the number and unit printed on your battery')}</h2>
        <p className={ui.hint}>{L('제품 뒷면, 바닥, 옆면 스티커나 상자에 적혀 있어요.', 'Look on the back, bottom or side sticker, or on the box.')}</p>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="cp-cap">{L('숫자', 'Number')}</label>
          <input id="cp-cap" className={`${ui.input} ${ui.inputLg}`} inputMode="decimal" autoComplete="off" placeholder={L('예: 20,000', 'e.g. 20,000')}
            value={capText} onChange={e => setCapText(e.target.value.slice(0, 12))} disabled={unit === 'unknown'} />
        </div>
        <div className={ui.field}>
          <span className={ui.label}>
            {L('숫자 뒤에 붙은 글자를 골라 주세요', 'Pick the letters after the number')}
            <button type="button" className={s.help} aria-expanded={showLabels} onClick={() => setShowLabels(!showLabels)}>
              <HelpCircle size={16} />{L('라벨 예시', 'Label examples')}
            </button>
          </span>
          <div className={s.unit_grid}>{unitButtons.map(b => chip(unit, b.u, pickUnit, b.label, b.sub))}</div>
        </div>
        {notice && <div className={`${ui.notice} ${ui.blue}`}>{notice}</div>}

        {showLabels && (
          <div className={s.labels}>
            <div className={ui.chips} role="tablist" aria-label={L('라벨 종류', 'Label type')}>
              {LABEL_KINDS.map(k => chip(labelKind, k, setLabelKind, labelName(k, ko)))}
            </div>
            <BatteryLabel kind={labelKind} ko={ko} />
          </div>
        )}

        {unit === 'mAh' && (
          <>
            <div className={`${ui.notice} ${ui.green}`}>{L('휴대폰 배터리처럼 적는 방식이에요. 그대로 계산할게요 👍', 'That’s how phone batteries are rated — we’ll convert it 👍')}</div>
            <details className={s.more}>
              <summary>{L('더 정확하게 (선택)', 'More accurate (optional)')}</summary>
              <p className={ui.hint}>{L('라벨에 Wh 숫자도 있나요? 있으면 그걸 넣는 게 더 정확해요. 셀 전압은 제조사마다 3.7V(샤오미) 또는 3.6V(앤커)로 적어요.', 'Is there also a Wh number? That is more accurate. Makers convert at 3.7 V (Xiaomi) or 3.6 V (Anker) per cell.')}</p>
              <div className={ui.chips}>
                {MAH_VOLTS.map(v => chip(mahV, v, setMahV, `${v}V`))}
                <button type="button" className={ui.chip} onClick={() => { setCapText(''); pickUnit('Wh'); }}>{L('Wh로 바꿔 입력', 'Enter Wh instead')}</button>
              </div>
            </details>
          </>
        )}

        {unit === 'Ah' && (
          <div className={s.grid2}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="cp-ahv">{L('V(볼트) 숫자도 적혀 있나요?', 'Volts (V) on the label')}</label>
              <div className={ui.inputGroup}>
                <input id="cp-ahv" className={ui.input} inputMode="decimal" value={ahV} onChange={e => setAhV(e.target.value.slice(0, 6))} />
                <span className={ui.unit}>V</span>
              </div>
              <p className={ui.hint}>{L('캠핑용 배터리는 대부분 12V예요 (리튬인산철은 12.8V로 적기도 해요).', 'Most camping batteries are 12 V (LiFePO4 is often labelled 12.8 V).')}</p>
            </div>
            <div className={ui.field}>
              <span className={ui.label}>{L('배터리 종류', 'Battery type')}</span>
              <div className={ui.chips}>
                {chip(chem, 'lifepo4', setChem, L('리튬인산철(LiFePO4)', 'Lithium (LiFePO4)'))}
                {chip(chem, 'leadAcid', setChem, L('납산·AGM', 'Lead-acid / AGM'))}
                {chip(chem, 'unknown', setChem, L('모름', 'Not sure'))}
              </div>
              <p className={ui.hint}>{chem === 'lifepo4'
                ? L(`리튬인산철은 거의 다 쓸 수 있어요 (${USABLE.lifepo4 * 100}%, Dometic 안내).`, `LiFePO4 can use nearly all of it (${USABLE.lifepo4 * 100}%, per Dometic).`)
                : chem === 'leadAcid'
                  ? L('납산 배터리는 절반 넘게 쓰면 수명이 크게 줄어요 (50%만 계산).', 'Lead-acid loses life when drained past half (50% counted).')
                  : L('종류를 모르면 가장 적게 쓸 수 있는 납산 기준(50%)으로 계산해요.', 'If unsure we count 50%, the lead-acid limit, to stay on the safe side.')}</p>
            </div>
          </div>
        )}

        {unit === 'Wh' && <div className={`${ui.notice} ${ui.green}`}>{L('가장 정확한 숫자예요 👍', 'That’s the most accurate number 👍')}</div>}

        {unit === 'kWh' && (
          <>
            <div className={ui.field}>
              <span className={ui.label}>{L('전기차인가요?', 'Is it an electric car?')}</span>
              <div className={ui.chips}>{chip(isEv, true, setIsEv, L('예', 'Yes'))}{chip(isEv, false, setIsEv, L('아니요', 'No'))}</div>
            </div>
            {isEv && (
              <>
                <div className={s.grid2}>
                  <div className={ui.field}>
                    <label className={ui.label} htmlFor="cp-now">{L('지금 배터리가 몇 % 남았나요?', 'Battery left now')}</label>
                    <div className={ui.inputGroup}><input id="cp-now" className={ui.input} inputMode="numeric" value={nowPct} onChange={e => setNowPct(e.target.value.slice(0, 3))} /><span className={ui.unit}>%</span></div>
                    <input type="range" min={0} max={100} value={Number.isFinite(num(nowPct)) ? num(nowPct) : 0} onChange={e => setNowPct(e.target.value)} className={s.range} aria-label={L('지금 배터리 %', 'Battery left now %')} />
                  </div>
                  <div className={ui.field}>
                    <label className={ui.label} htmlFor="cp-keep">{L('몇 %까지만 쓸 건가요?', 'Stop at')}</label>
                    <div className={ui.inputGroup}><input id="cp-keep" className={ui.input} inputMode="numeric" value={keepPct} onChange={e => setKeepPct(e.target.value.slice(0, 3))} /><span className={ui.unit}>%</span></div>
                    <input type="range" min={0} max={100} value={Number.isFinite(num(keepPct)) ? num(keepPct) : 0} onChange={e => setKeepPct(e.target.value)} className={s.range} aria-label={L('남길 배터리 %', 'Stop at %')} />
                  </div>
                </div>
                <p className={ui.hint}>{L('집에 돌아갈 만큼 남겨 두세요. 차량 V2L 설정에서 정한 %에 닿으면 전기가 자동으로 끊겨요. 배터리 용량(kWh)은 차량 설명서나 제조사 홈페이지의 "배터리 용량"에서 찾을 수 있어요.', 'Keep enough to drive home — V2L cuts off at the % set in the car. Battery capacity (kWh) is in the owner’s manual or on the maker’s spec page.')}</p>
              </>
            )}
          </>
        )}

        {unit === 'W' && !wAsWh && (
          <div className={`${ui.notice} ${ui.amber} ${s.wcard}`}>
            <strong>{L('잠깐요! W는 보통 "용량"이 아니에요.', 'Hold on — W is usually not the capacity.')}</strong>
            <p>{L('W는 한 번에 낼 수 있는 힘(출력)이에요. 물통으로 치면 수도꼭지 세기예요. 우리가 알아야 하는 건 물통 크기(용량)예요. 라벨에서 Wh나 mAh 글자를 한 번 더 찾아봐 주세요.', 'W is how much power it can push at once — the faucet, not the tank. We need the tank size (capacity). Look again for Wh or mAh on the label.')}</p>
            <div className={s.btn_row}>
              <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={resetUnit}>{L('다시 찾아볼게요', 'I’ll look again')}</button>
              <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={wasOutput}>{L('이 숫자는 출력이었어요', 'That number was the output')}</button>
              <button type="button" className={`${ui.button} ${ui.ghost}`} onClick={() => setWAsWh(true)}>{L('정말 W로만 적혀 있어요', 'It really only says W')}</button>
            </div>
          </div>
        )}
        {unit === 'W' && wAsWh && (
          <div className={`${ui.notice} ${ui.gray}`}>{L('판매 페이지에 용량을 W로 잘못 적는 경우가 많아요. 이 숫자를 Wh로 보고 계산하지만 실제와 크게 다를 수 있어요.', 'Shops often list capacity as W by mistake. We treat it as Wh, but the result may be far off.')}</div>
        )}

        {unit === 'unknown' && (
          <div className={s.rough}>
            <p className={ui.hint}>{L('위 라벨 예시에서 초록색 글자(Wh·mAh)를 찾아보세요. 제품 이름을 인터넷에 검색해서 Wh 숫자를 찾으면 가장 정확해요. 그래도 모르면 대략 크기로 골라 주세요.', 'Look for the green items (Wh or mAh) in the examples above, or search the product name for its Wh. Still stuck? Pick a rough size.')}</p>
            <div className={s.rough_grid}>
              {ROUGH_SIZES.map(r => chip(rough, r.wh, setRough, ko ? r.ko : r.en, `${nf(r.wh)}Wh`))}
            </div>
          </div>
        )}

        {battery && !battery.ok && (unit !== 'unknown') && (
          <div className={`${ui.notice} ${ui.amber}`}>{battery.reason === 'keep'
            ? L('남길 %가 지금 배터리보다 많거나 같아요.', 'The stop-at % is at or above the battery left now.')
            : battery.reason === 'pct' ? L('%는 0~100 사이로 넣어 주세요.', 'Enter percentages between 0 and 100.')
            : battery.reason === 'volts' ? L('V(볼트)를 숫자로 넣어 주세요.', 'Enter the voltage as a number.')
            : L('숫자를 넣어 주세요.', 'Enter the number from the label.')}</div>
        )}

        <details className={s.more}>
          <summary>{L('더 정확하게 (선택) — 콘센트·최대 출력', 'More accurate (optional) — outlets and max output')}</summary>
          <div className={ui.field}>
            <span className={ui.label}>{L('220V 콘센트 구멍(집 콘센트 모양)이 있나요?', 'Does it have a regular wall outlet (AC)?')}</span>
            <div className={ui.chips}>
              {chip(outlet, 'yes', setOutlet, L('있어요', 'Yes'))}
              {chip(outlet, 'usb', setOutlet, L('USB만 있어요', 'USB only'))}
              {chip(outlet, 'unknown', setOutlet, L('모르겠어요', 'Not sure'))}
            </div>
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="cp-max">{L('최대 출력(W) 숫자를 알면 넣어 주세요', 'Max output (W), if you know it')}</label>
            <div className={ui.inputGroup}><input id="cp-max" className={ui.input} inputMode="decimal" placeholder={L('예: 1800', 'e.g. 1800')} value={maxOutText} onChange={e => setMaxOutText(e.target.value.slice(0, 8))} /><span className={ui.unit}>W</span></div>
            <p className={ui.hint}>{L('"AC 출력", "정격 출력", "Output" 옆에 적혀 있어요. 넣으면 한꺼번에 켤 수 있는지도 확인해요.', 'Printed next to “AC Output”, “Rated output” or “Output”. We use it to check what can run at once.')}</p>
          </div>
          <div className={ui.field}>
            <span className={ui.label}>{L('변환 효율 (전기를 바꾸며 잃는 양)', 'Conversion efficiency')}</span>
            <div className={ui.chips}>{EFF_OPTIONS.map(o => chip(eff, o.eff, setEff, ko ? o.ko : o.en))}</div>
            <p className={ui.hint}>{L('제조사 안내는 85%예요. 한 리뷰에서 Jackery 240 v2를 직접 재 보니 콘센트 출력 75%, 12V 출력 86%였어요. 넉넉하게 잡고 싶으면 75%를 고르세요.', 'Makers quote 85%. One reviewer measured a Jackery 240 v2 at 75% through AC and 86% through 12 V. Pick 75% for a cautious estimate.')}</p>
          </div>
        </details>
      </section>

      {/* ── 2단계 ── */}
      {batOk && (
        <section className={`${ui.card} ${s.card}`}>
          <h2 className={ui.cardTitle}><span className={s.step_no}>2</span>{L('어떤 전자제품을 쓸 건가요?', 'What will you plug in?')}</h2>
          <p className={ui.hint}>{L('누르면 보통 제품의 평균값으로 계산해요. 내 제품 값을 알면 아래에서 바꿀 수 있어요.', 'Tap to add — typical values are used. Enter your own numbers below if you know them.')}</p>
          <div className={s.search}>
            <Search size={16} aria-hidden />
            <input className={ui.input} placeholder={L('제품 이름 검색 (예: 장판)', 'Search (e.g. fridge)')} value={query} onChange={e => setQuery(e.target.value.slice(0, 20))} aria-label={L('제품 검색', 'Search devices')} />
          </div>
          {!q && (
            <div className={`${ui.segmented} ${s.cats}`} role="tablist" aria-label={L('제품 분류', 'Category')}>
              {CATEGORIES.map(c => (
                <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} className={`${ui.segment} ${cat === c.id ? ui.segmentActive : ''}`} onClick={() => setCat(c.id)}>{ko ? c.ko : c.en}</button>
              ))}
            </div>
          )}
          <div className={s.presets}>
            {shown.map(a => {
              const on = items.some(i => i.presetId === a.id);
              return (
                <button key={a.id} type="button" aria-pressed={on} className={`${s.preset} ${on ? s.preset_on : ''}`} onClick={() => togglePreset(a.id)}>
                  <span className={s.preset_icon} aria-hidden>{a.icon}</span>
                  <span className={s.preset_name}>{ko ? a.ko : a.en}</span>
                  <span className={s.preset_w}>{nf(applianceW(a, ko))}W{a.duty < 1 ? L(` · 평균 ${nf(a.w * a.duty, 1)}W`, ` · avg ${nf(a.w * a.duty, 1)} W`) : a.measuredAvg ? L(' 평균', ' avg') : ''}</span>
                </button>
              );
            })}
            {shown.length === 0 && <p className={ui.hint}>{L('찾는 제품이 없어요. 아래 "목록에 없는 제품 추가"를 써 주세요.', 'No match — use “Add a device not listed” below.')}</p>}
          </div>

          {items.length > 0 && (
            <ul className={s.items}>
              {items.map(it => {
                const p = presetOf(it);
                const l = loads.find(x => x.id === it.key);
                const noAc = outlet === 'usb' && it.port === 'ac';
                return (
                  <li key={it.key} className={s.item}>
                    <div className={s.item_head}>
                      <span className={s.item_name}>{p?.icon ?? '🔌'} {nameOf(it)}</span>
                      <span className={`${ui.badge} ${l?.mine ? ui.green : ui.gray}`}>{l?.mine ? L('내 제품 값 사용 중', 'Your numbers') : L('평균값 사용 중', 'Typical value')}</span>
                      <button type="button" className={s.del} onClick={() => setItems(items.filter(i => i !== it))} aria-label={L(`${nameOf(it)} 삭제`, `Remove ${nameOf(it)}`)}><Trash2 size={16} /></button>
                    </div>
                    {p && !l?.mine && <p className={s.item_note}>{ko ? p.rangeKo : p.rangeEn}{!p.dutySourced && p.duty === 1 ? L(' · 켜졌다 꺼졌다 하는 비율은 근거 자료가 없어 계속 켜진 것으로 계산해요', ' · no published on/off ratio, so counted as always on') : ''}</p>}
                    {noAc && <div className={`${ui.notice} ${ui.amber}`}>{L(`이 배터리에는 콘센트가 없어서 ${nameOf(it)}은(는) 꽂을 수 없어요.`, `No wall outlet on this battery — the ${nameOf(it)} can’t plug in.`)}</div>}
                    <div className={s.item_row}>
                      <span className={s.row_label}>{L('개수', 'Qty')}</span>
                      {stepper(L('개수', 'quantity'), String(it.count),
                        () => update(it.key, { count: Math.max(1, it.count - 1) }),
                        () => update(it.key, { count: Math.min(20, it.count + 1) }),
                        <span className={s.step_val}>{it.count}</span>)}
                    </div>
                    <div className={s.item_row}>
                      <span className={s.row_label}>{L('하루 사용 시간', 'Use per day')}</span>
                      {stepper(L('사용 시간', 'time'), hoursLabel(it), () => stepHours(it, -1), () => stepHours(it, 1),
                        <span className={s.step_input}>
                          <input className={ui.input} inputMode="decimal" value={it.hoursText} onChange={e => update(it.key, { hoursText: e.target.value.slice(0, 5) })} aria-label={L('하루 사용 시간', 'Use per day')} />
                          <span>{it.minutes ? L('분', 'min') : L('시간', 'h')}</span>
                        </span>)}
                      <button type="button" className={`${ui.chip} ${ui.pill}`} onClick={() => {
                        const h = num(it.hoursText);
                        update(it.key, it.minutes
                          ? { minutes: false, hoursText: Number.isFinite(h) ? String(Math.round((h / 60) * 10) / 10) : '1' }
                          : { minutes: true, hoursText: Number.isFinite(h) ? String(Math.round(h * 60)) : '30' });
                      }}>{it.minutes ? L('시간으로', 'in hours') : L('분으로', 'in minutes')}</button>
                    </div>
                    <details className={s.more}>
                      <summary>{L('내 제품 값 입력하기', 'Enter your device’s numbers')}</summary>
                      <p className={ui.hint}>{L('제품 라벨이나 설명서에 적힌 숫자와 글자를 그대로 넣어 주세요. "소비전력" 또는 "Power" 옆 숫자예요.', 'Copy the number and unit from the label or manual — next to “Power” or “Rated input”.')}</p>
                      <div className={s.custom_row}>
                        <input className={ui.input} inputMode="decimal" placeholder={L('숫자', 'Number')} value={it.custom?.value ?? ''}
                          onChange={e => update(it.key, { custom: { unit: it.custom?.unit ?? 'W', volts: it.custom?.volts ?? MAINS_V[loc], value: e.target.value.slice(0, 8) } })} aria-label={L('내 제품 숫자', 'Your number')} />
                        <div className={ui.chips}>
                          {(['W', 'A', 'kWh'] as CustomUnit[]).map(u => chip(it.custom?.unit ?? 'W', u,
                            v => update(it.key, { custom: { value: it.custom?.value ?? '', volts: it.custom?.volts ?? MAINS_V[loc], unit: v } }),
                            u === 'kWh' ? L('kWh/월', 'kWh/month') : u))}
                        </div>
                      </div>
                      {it.custom?.unit === 'A' && (
                        <div className={ui.field}>
                          <span className={ui.label}>{L('몇 V 제품인가요?', 'What voltage?')}</span>
                          <div className={ui.chips}>{(ko ? [220, 12] : [120, 12]).map(v => chip(it.custom!.volts, v, vv => update(it.key, { custom: { ...it.custom!, volts: vv } }), `${v}V`))}</div>
                          {Number.isFinite(num(it.custom.value)) && <p className={ui.hint}>{`${it.custom.volts}V × ${it.custom.value}A = ${nf(ampsToW(num(it.custom.value), it.custom.volts), 1)}W${L('예요', '')}`}</p>}
                        </div>
                      )}
                      {it.custom?.unit === 'kWh' && <p className={ui.hint}>{L('에너지소비효율 라벨의 "월간 소비전력량"이에요. 이미 평균이라 켜짐 비율은 100%로 계산해요.', 'Monthly energy use from an energy label. It is already an average, so on-time is 100%.')}</p>}
                      <div className={ui.field}>
                        <label className={ui.label} htmlFor={`duty-${it.key}`}>{L('켜져 있는 비율 (고급)', 'On-time % (advanced)')}</label>
                        <div className={ui.inputGroup}>
                          <input id={`duty-${it.key}`} className={ui.input} inputMode="numeric" placeholder={String(Math.round((p?.duty ?? 1) * 100))} value={it.dutyText} onChange={e => update(it.key, { dutyText: e.target.value.slice(0, 3) })} />
                          <span className={ui.unit}>%</span>
                        </div>
                        <p className={ui.hint}>{L('냉장고·장판처럼 온도에 따라 켜졌다 꺼졌다 하는 제품은 실제로 켜져 있는 시간이 더 짧아요. 예: 캠핑 냉장고는 제조사 자료상 약 30%.', 'Thermostat devices cycle on and off. Example: maker data puts a compressor fridge at about 30%.')}</p>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}

          <details className={s.more} open={addOpen} onToggle={e => setAddOpen((e.target as HTMLDetailsElement).open)}>
            <summary>{L('＋ 목록에 없는 제품 추가', '+ Add a device not listed')}</summary>
            <div className={s.grid2}>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="cp-nname">{L('이름', 'Name')}</label>
                <input id="cp-nname" className={ui.input} value={nName} placeholder={L('예: 전기 온풍기', 'e.g. Heated seat')} onChange={e => setNName(e.target.value.slice(0, 30))} />
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="cp-nval">{L('라벨 숫자', 'Number on the label')}</label>
                <input id="cp-nval" className={ui.input} inputMode="decimal" value={nValue} onChange={e => setNValue(e.target.value.slice(0, 8))} />
                <div className={ui.chips}>{(['W', 'A', 'kWh'] as CustomUnit[]).map(u => chip(nUnit, u, setNUnit, u === 'kWh' ? L('kWh/월', 'kWh/month') : u))}</div>
                {nUnit === 'A' && <div className={ui.chips}>{(ko ? [220, 12] : [120, 12]).map(v => chip(nVolts, v, setNVolts, `${v}V`))}</div>}
              </div>
              <div className={ui.field}>
                <span className={ui.label}>{L('어디에 꽂나요?', 'Plugs into')}</span>
                <div className={ui.chips}>{(['ac', 'usb', 'dc'] as Port[]).map(p => chip(nPort, p, setNPort, portName(p)))}</div>
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="cp-nh">{L('하루 사용 시간', 'Hours per day')}</label>
                <div className={ui.inputGroup}><input id="cp-nh" className={ui.input} inputMode="decimal" value={nHours} onChange={e => setNHours(e.target.value.slice(0, 4))} /><span className={ui.unit}>{L('시간', 'h')}</span></div>
              </div>
            </div>
            <button type="button" className={`${ui.button} ${ui.primary}`} onClick={addCustom} disabled={!(num(nValue) > 0)}>{L('추가하기', 'Add')}</button>
          </details>
        </section>
      )}

      {/* ── 3단계 ── */}
      {batOk && (
        <section className={`${ui.card} ${s.card}`} aria-live="polite">
          <h2 className={ui.cardTitle}><span className={s.step_no}>3</span>{L('결과', 'Result')}</h2>
          {!result ? <p className={ui.hint}>{L('전자제품을 골라 주세요.', 'Pick at least one device.')}</p> : (
            <>
              <div className={s.big}>
                <p><span aria-hidden>🔋</span> {L('전부 같이 켜두면', 'Everything on together:')} <strong>{L(`약 ${fmtDur(result.hoursAll)}`, `about ${fmtDur(result.hoursAll)}`)}</strong></p>
                {Number.isFinite(result.days) && (
                  <p><span aria-hidden>🏕️</span> {L('하루 사용 기준', 'With daily use as set:')} <strong>{L(`약 ${nf(result.days, 1)}일`, `about ${nf(result.days, 1)} days`)}</strong> <span className={s.phrase}>({dayPhrase(result.days)})</span></p>
                )}
                {approx && <span className={`${ui.badge} ${ui.gray}`}>{L('평균값으로 계산한 대략적인 결과예요', 'Estimate based on typical values')}</span>}
              </div>

              {Number.isFinite(result.days) && result.dailyWh > 0 && (
                <div className={s.bar_wrap}>
                  <p className={s.bar_title}>{L(`하루에 쓰는 양 ${nf(result.dailyWh)}Wh / 쓸 수 있는 양 ${nf(batOk.usableWh)}Wh`, `Daily use ${nf(result.dailyWh)} Wh of ${nf(batOk.usableWh)} Wh usable`)}</p>
                  <div className={s.bar} role="img" aria-label={L('제품별 하루 사용량 비율', 'Share of daily use by device')}>
                    {result.shares.map((sh, i) => (
                      <span key={sh.id} className={`${s.seg} ${s[`tone_${BAR_TONES[i % BAR_TONES.length]}`]}`} style={{ width: `${(sh.wh / Math.max(result.dailyWh, batOk.usableWh)) * 100}%` }} />
                    ))}
                  </div>
                  <ul className={s.legend}>
                    {result.shares.map((sh, i) => (
                      <li key={sh.id}>
                        <span className={`${s.dot} ${s[`tone_${BAR_TONES[i % BAR_TONES.length]}`]}`} aria-hidden />
                        {itemName(sh.id)} {nf(sh.pct)}%{top && top.id === sh.id && result.shares.length > 1 && <strong className={s.top}>{L(' · 전기를 가장 많이 써요', ' · uses the most')}</strong>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {warns.filter(w => w.code !== 'no-ac').length > 0 && (
                <ul className={s.warns}>
                  {warns.filter(w => w.code !== 'no-ac').map((w, i) => <li key={i} className={`${ui.notice} ${ui.amber}`}>{warnText(w)}</li>)}
                </ul>
              )}

              <details className={s.more}>
                <summary>{L('어떻게 계산했나요?', 'How was this calculated?')}</summary>
                <ol className={s.how}>{howLines.map((t, i) => <li key={i}>{t}</li>)}</ol>
                <p className={ui.hint}>{L(`효율 ${eff}는 파워뱅크가 전기를 바꾸면서 잃는 양을 뺀 값이에요. 제조사(Jackery·Anker)는 85%로 안내하지만, 독립 측정에서는 콘센트 출력 62~75%, 12V 출력 53~86%로 나온 사례도 있어요. 위 "더 정확하게"에서 바꿀 수 있어요.`, `Efficiency ${eff} covers conversion losses. Makers (Jackery, Anker) plan on 85%, but independent tests have measured 62–75% through AC and 53–86% through 12 V. Change it under “More accurate” above.`)}</p>
              </details>

              <div className={s.btn_row}>
                <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={copy}><Copy size={16} />{copied || L('결과 복사', 'Copy result')}</button>
              </div>
            </>
          )}
          <p className={s.cold}>{L('추운 날에는 배터리가 덜 나와요. 리튬인산철 시험에서 -10°C 약 15%, -20°C 약 35% 줄었어요. 실제 사용 시간은 제품과 환경에 따라 달라요.', 'Batteries give less in the cold: LiFePO4 tests lost about 15% at 14°F (-10°C) and 35% at -4°F (-20°C). Real runtime depends on your gear and conditions.')}</p>
        </section>
      )}

      <ShareBar title={titleStr} description={descStr} />
      <RelatedTools toolId="utilities/lifestyle/camping-power-calc" />
      {seo}
    </div>
  );
}
