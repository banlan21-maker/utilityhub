'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { PaintRoller, Copy, Plus, Trash2, Timer, ClipboardList, ArrowRight } from 'lucide-react';
import NavigationActions from '@/app/components/NavigationActions';
import ToolHeader from '@/app/components/ToolHeader';
import RelatedTools from '@/app/components/RelatedTools';
import ShareBar from '@/app/components/ShareBar';
import { Link } from '@/i18n/routing';
import {
  judgeDew, wftForDft, dftFromWft, thinnedSolids, coatQuantity, mixAmounts, recoatWindow,
  LOSS_PRESETS, UNIT, cToF, fToC, DEFAULT_RH_MAX, type MixBasis, type MixBy, type Verdict,
} from '@/lib/paintCalc';
import { TAB_SLUGS, type PaintTab } from './tabs';
import s from './paint-calc.module.css';
import { ui } from '@/app/components/ui';

// 계산 규칙은 src/lib/paintCalc.ts. 여기는 화면·단위 변환·브라우저 저장만.

type Units = 'metric' | 'us';
interface CoatRow { id: number; name: string; solids: string; dft: string; loss: string; can: string; price: string }
interface LogEntry { at: string; t: number; rh: number; s: number | null; dp: number; spread: number; verdict: Verdict; units: Units }
interface Recoat { id: number; label: string; finishedAt: string; minH: number; maxH: number | null }

const SAVE_KEY = 'paint-calc-v1';
const LOG_KEY = 'paint-calc-log';
const RECOAT_KEY = 'paint-calc-recoat';
const PAGE = '/utilities/utility/paint-calc';

const num = (v: string) => (v.trim() === '' ? NaN : Number(v));
const dec = (raw: string, allowMinus = false) => {
  const cleaned = raw.replace(allowMinus ? /[^0-9.-]/g : /[^0-9.]/g, '');
  const minus = allowMinus && cleaned.startsWith('-') ? '-' : '';
  const [int, ...d] = cleaned.replace(/-/g, '').split('.');
  return minus + (d.length ? `${int}.${d.join('').slice(0, 3)}` : int);
};
/** 결과마다 붙는 "계산 근거" 접기 — 공식과 대입값 */
function Basis({ label, children }: { label: string; children: React.ReactNode }) {
  return <details className={s.basis}><summary>{label}</summary><div className={s.basis_body}>{children}</div></details>;
}

const readJson = <T,>(key: string, fallback: T): T => {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
};
const writeJson = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 저장 막힘 */ } };

const defaultRows = (us: boolean): CoatRow[] => [
  { id: 1, name: 'primer', solids: '65', dft: us ? '3' : '75', loss: '30', can: us ? '5' : '18', price: '' },
  { id: 2, name: 'topcoat', solids: '55', dft: us ? '2' : '50', loss: '30', can: us ? '5' : '18', price: '' },
];

export default function PaintCalcClient({ seo, initialTab, initialArea }: { seo?: React.ReactNode; initialTab: PaintTab; initialArea: number | null }) {
  const locale = useLocale();
  const isKo = locale === 'ko';
  const L = (ko: string, en: string) => (isKo ? ko : en);
  const nf = (n: number, d = 1) => n.toLocaleString(isKo ? 'ko-KR' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

  const [tab, setTab] = useState<PaintTab>(initialTab);
  const [units, setUnits] = useState<Units>(isKo ? 'metric' : 'us');
  const us = units === 'us';

  // ① 이슬점
  const [temp, setTemp] = useState(isKo ? '20' : '68');
  const [rh, setRh] = useState('60');
  const [surf, setSurf] = useState(isKo ? '18' : '64');
  const [margin, setMargin] = useState(isKo ? '3' : '5');
  const [rhMax, setRhMax] = useState(String(DEFAULT_RH_MAX));
  const [log, setLog] = useState<LogEntry[]>([]);
  // ② 도막 두께
  const [filmMode, setFilmMode] = useState<'toWft' | 'toDft'>('toWft');
  const [filmVal, setFilmVal] = useState(isKo ? '100' : '4');
  const [solids, setSolids] = useState('65');
  const [thinner, setThinner] = useState('0');
  // ③ 소요량
  const areaFor = (m2: number, u: Units) => String(u === 'us' ? Math.round(m2 * UNIT.ft2PerM2 * 10) / 10 : m2);
  const [area, setArea] = useState(initialArea != null ? areaFor(initialArea, isKo ? 'metric' : 'us') : isKo ? '500' : '5000');
  const [areaFromMetal, setAreaFromMetal] = useState(initialArea != null);
  const [rows, setRows] = useState<CoatRow[]>(() => defaultRows(!isKo));
  // ④ 혼합비
  const [parts, setParts] = useState(['4', '1', '']);
  const [basis, setBasis] = useState<MixBasis>('weight');
  const [mixBy, setMixBy] = useState<MixBy>('total');
  const [mixAmt, setMixAmt] = useState('10');
  const [measure, setMeasure] = useState<'scale' | 'cup'>('scale');
  const [sg, setSg] = useState(['1.5', '1.0', '0.9']);
  const [packs, setPacks] = useState(['', '']);
  const [potLife, setPotLife] = useState('');
  const [mixStart, setMixStart] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // 재도장
  const [recoats, setRecoats] = useState<Recoat[]>([]);
  const [rcLabel, setRcLabel] = useState('');
  const [rcAt, setRcAt] = useState('');
  const [rcMin, setRcMin] = useState('');
  const [rcMax, setRcMax] = useState('');

  const [copied, setCopied] = useState('');
  const loaded = useRef(false);

  // 지난번 입력값 불러오기 (첫 화면은 서버와 같게 그린 뒤 바꾼다)
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const v = readJson<Record<string, unknown> | null>(SAVE_KEY, null);
      if (v) {
        const str = (k: string, set: (x: string) => void) => { if (typeof v[k] === 'string') set(v[k] as string); };
        if (v.units === 'metric' || v.units === 'us') { setUnits(v.units); if (initialArea != null) setArea(areaFor(initialArea, v.units)); }
        str('temp', setTemp); str('rh', setRh); str('surf', setSurf); str('margin', setMargin); str('rhMax', setRhMax);
        if (v.filmMode === 'toWft' || v.filmMode === 'toDft') setFilmMode(v.filmMode);
        str('filmVal', setFilmVal); str('solids', setSolids); str('thinner', setThinner);
        if (initialArea == null) str('area', setArea);
        if (Array.isArray(v.rows) && v.rows.length) setRows(v.rows as CoatRow[]);
        if (Array.isArray(v.parts)) setParts(v.parts as string[]);
        if (v.basis === 'weight' || v.basis === 'volume') setBasis(v.basis);
        if (v.mixBy === 'total' || v.mixBy === 'base' || v.mixBy === 'hardener') setMixBy(v.mixBy);
        str('mixAmt', setMixAmt);
        if (v.measure === 'scale' || v.measure === 'cup') setMeasure(v.measure);
        if (Array.isArray(v.sg)) setSg(v.sg as string[]);
        if (Array.isArray(v.packs)) setPacks(v.packs as string[]);
        str('potLife', setPotLife);
      }
      setLog(readJson<LogEntry[]>(LOG_KEY, []));
      setRecoats(readJson<Recoat[]>(RECOAT_KEY, []));
      loaded.current = true;
    });
    return () => cancelAnimationFrame(id);
  }, [initialArea]);

  useEffect(() => {
    if (!loaded.current) return;
    writeJson(SAVE_KEY, { units, temp, rh, surf, margin, rhMax, filmMode, filmVal, solids, thinner, area, rows, parts, basis, mixBy, mixAmt, measure, sg, packs, potLife });
  }, [units, temp, rh, surf, margin, rhMax, filmMode, filmVal, solids, thinner, area, rows, parts, basis, mixBy, mixAmt, measure, sg, packs, potLife]);

  // 가사시간 타이머·재도장 남은 시간
  const ticking = mixStart != null || recoats.length > 0;
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticking]);

  const TAB_TITLE: Record<PaintTab, [string, string]> = {
    dew: ['이슬점 도장 판정', 'Dew point check'],
    film: ['도막 두께 WFT·DFT', 'WFT / DFT'],
    coverage: ['도료 소요량', 'Paint coverage'],
    mix: ['2액형 혼합비', 'Mixing ratio'],
  };
  const tabName = (t: PaintTab) => (isKo ? TAB_TITLE[t][0] : TAB_TITLE[t][1]);
  useEffect(() => {
    document.title = isKo ? `${TAB_TITLE[tab][0]} — 도장 계산기 | Utility Hub` : `${TAB_TITLE[tab][1]} — Paint Calculator | Utility Hub`;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 제목 표는 고정
  }, [tab, isKo]);

  const goTab = (t: PaintTab) => {
    setTab(t);
    try { window.history.replaceState(null, '', `${window.location.pathname}?tab=${TAB_SLUGS[t]}`); } catch { /* 무시 */ }
  };

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(L('✓ 복사했습니다', '✓ Copied')); }
    catch { setCopied(L('복사하지 못했습니다 — 직접 선택해 복사하세요', 'Could not copy — select the text manually')); }
    setTimeout(() => setCopied(''), 2200);
  };

  /* ── 단위 ── */
  const tU = us ? '℉' : '℃';
  const toC = (v: number) => (us ? fToC(v) : v);
  const fromC = (c: number) => (us ? cToF(c) : c);
  const dU = us ? '℉' : '℃'; // 온도 차이
  const thU = us ? 'mil' : 'µm';
  const toUm = (v: number) => (us ? v * UNIT.umPerMil : v);
  const fromUm = (um: number) => (us ? um / UNIT.umPerMil : um);
  const thFmt = (um: number) => (us ? nf(um / UNIT.umPerMil, 1) : nf(Math.round(um), 0));
  const aU = us ? 'ft²' : '㎡';
  const vU = us ? 'gal' : 'L';
  const rateU = us ? 'ft²/gal' : '㎡/L';
  const rateOut = (m2PerL: number) => (us ? (m2PerL * UNIT.ft2PerM2) / UNIT.galPerL : m2PerL);
  const volOut = (l: number) => (us ? l * UNIT.galPerL : l);
  const money = (n: number) => (isKo ? `${Math.round(n).toLocaleString('ko-KR')}원` : `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`);

  const switchUnits = (u: Units) => {
    if (u === units) return;
    const toUs = u === 'us';
    const conv = (v: string, f: (x: number) => number, d: number) => (v.trim() === '' || Number.isNaN(Number(v)) ? v : String(Math.round(f(Number(v)) * 10 ** d) / 10 ** d));
    setTemp(t => conv(t, toUs ? cToF : fToC, 1));
    setSurf(t => conv(t, toUs ? cToF : fToC, 1));
    setMargin(toUs ? '5' : '3');
    setFilmVal(v => conv(v, x => (toUs ? x / UNIT.umPerMil : x * UNIT.umPerMil), toUs ? 1 : 0));
    setArea(v => conv(v, x => (toUs ? x * UNIT.ft2PerM2 : x / UNIT.ft2PerM2), 1));
    setRows(rs => rs.map(r => ({
      ...r,
      dft: conv(r.dft, x => (toUs ? x / UNIT.umPerMil : x * UNIT.umPerMil), toUs ? 1 : 0),
      can: toUs ? (r.can === '18' || r.can === '20' || r.can === '16' ? '5' : r.can === '4' ? '1' : conv(r.can, x => x * UNIT.galPerL, 2)) : (r.can === '5' ? '18' : r.can === '1' ? '4' : conv(r.can, x => x / UNIT.galPerL, 1)),
    })));
    setUnits(u);
  };

  /* ── ① 이슬점 ── */
  const tN = num(temp), rhN = num(rh), sN = num(surf), mN = num(margin), rmN = num(rhMax);
  const dewErr = !(Number.isFinite(tN) && Number.isFinite(rhN)) ? null
    : toC(tN) < -20 || toC(tN) > 60 ? L('기온은 −20~60℃ 범위에서 계산합니다.', 'Air temperature must be between −4 and 140 ℉ (−20 to 60 ℃).')
    : rhN < 1 || rhN > 100 ? L('상대습도는 1~100% 범위로 넣으세요.', 'Relative humidity must be 1–100 %.')
    : Number.isFinite(sN) && (toC(sN) < -20 || toC(sN) > 80) ? L('표면온도는 −20~80℃ 범위로 넣으세요.', 'Surface temperature must be between −4 and 176 ℉.')
    : !(mN > 0) ? L('판정 기준(온도 차)을 0보다 크게 넣으세요.', 'Enter a margin above zero.')
    : !(rmN > 0 && rmN <= 100) ? L('습도 기준은 1~100%로 넣으세요.', 'Humidity limit must be 1–100 %.')
    : null;
  const dew = Number.isFinite(tN) && Number.isFinite(rhN) && !dewErr
    ? judgeDew({ tempC: toC(tN), rh: rhN, surfaceC: Number.isFinite(sN) ? toC(sN) : null, marginC: us ? (mN * 5) / 9 : mN, rhMax: rmN, displayScale: us ? 1.8 : 1 })
    : null;
  const tempGap = dew && dew.surfaceMeasured && Math.abs(dew.surfaceC - toC(tN)) >= 20;
  const verdictText = (v: Verdict) => (v === 'ok' ? L('도장 가능', 'OK to paint') : v === 'caution' ? L('주의 — 가능하지만 여유가 적음', 'Caution — OK, but little margin') : L('도장 불가', 'Do not paint'));
  const verdictIcon = (v: Verdict) => (v === 'ok' ? '✓' : v === 'caution' ? '!' : '✕');
  const reasonText = (r: string) => {
    if (!dew) return '';
    const sp = `${nf(us ? (dew.spreadC * 9) / 5 : dew.spreadC, 1)}${dU}`;
    const need = `${margin}${dU}`;
    if (r === 'spread') return L(`표면온도가 이슬점보다 ${sp} 높음 — 최소 ${need} 필요`, `Surface is only ${sp} above the dew point — at least ${need} needed`);
    if (r === 'rh') return L(`상대습도 ${rhN}% — 기준 ${rhMax}% 초과`, `Relative humidity ${rhN} % is above the ${rhMax} % limit`);
    if (r === 'spreadNear') return L(`표면온도와 이슬점 차이가 ${sp}로 기준(${need})에 가깝습니다. 기온이 떨어지거나 습도가 오르면 바로 결로가 생길 수 있어요.`, `The surface is ${sp} above the dew point, close to the ${need} limit. A small drop in temperature or rise in humidity can cause condensation.`);
    return L(`습도 ${rhN}%가 기준 ${rhMax}%에 가깝습니다. 습도 변화를 지켜보세요.`, `Humidity ${rhN} % is close to the ${rhMax} % limit. Keep an eye on it.`);
  };
  const logLine = (e: LogEntry) => {
    const d = new Date(e.at);
    const p = (n: number) => String(n).padStart(2, '0');
    const u = e.units === 'us' ? '℉' : '℃';
    const show = (c: number) => nf(e.units === 'us' ? cToF(c) : c, 1);
    const sp = nf(e.units === 'us' ? (e.spread * 9) / 5 : e.spread, 1);
    return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())} | ${L('기온', 'Air')} ${show(e.t)}${u} ${L('습도', 'RH')} ${e.rh}% ${e.s != null ? `${L('표면', 'Surface')} ${show(e.s)}${u}` : L('표면 미측정', 'surface not measured')} | ${L('이슬점', 'Dew point')} ${show(e.dp)}${u} | ${L('차이', 'Spread')} ${sp}${u} → ${verdictText(e.verdict)}`;
  };
  const addLog = () => {
    if (!dew) return;
    const entry: LogEntry = { at: new Date().toISOString(), t: toC(tN), rh: rhN, s: dew.surfaceMeasured ? dew.surfaceC : null, dp: dew.dewPointC, spread: dew.spreadC, verdict: dew.verdict, units };
    const next = [entry, ...log].slice(0, 50);
    setLog(next); writeJson(LOG_KEY, next);
  };

  /* ── ② 도막 두께 ── */
  // 희석률 칸을 비우면 "시너 안 넣음"(0)으로 본다
  const fv = num(filmVal), so = num(solids), th = thinner.trim() === '' ? 0 : num(thinner);
  const filmErr = !(fv > 0 && so > 0) ? null
    : so > 100 ? L('부피 고형분은 100%를 넘을 수 없습니다.', 'Volume solids cannot exceed 100 %.')
    : !(th >= 0 && th <= 50) ? L('희석률은 0~50%로 넣으세요.', 'Thinner must be 0–50 %.')
    : toUm(fv) > 5000 ? L('두께는 5,000µm 이하로 넣으세요.', 'Thickness must be under 200 mil.')
    : null;
  const filmOk = fv > 0 && so > 0 && !filmErr;
  const filmUm = filmOk ? (filmMode === 'toWft' ? wftForDft(toUm(fv), so, th) : dftFromWft(toUm(fv), so, th)) : 0;
  const filmWarn = [
    filmOk && so < 20 ? L('고형분이 20% 미만입니다. 제품 데이터시트 값(부피 고형분, Volume Solids)이 맞는지 확인하세요.', 'Solids under 20 % — check the data sheet value (volume solids).') : '',
    filmOk && so === 100 ? L('고형분 100%는 무용제 도료입니다. 데이터시트 값이 맞는지 확인하세요.', '100 % solids is a solvent-free coating — check the data sheet.') : '',
    filmOk && filmMode === 'toWft' && toUm(fv) > 1000 ? L('DFT 1,000µm 초과 — 후막형 도료가 아니면 값을 다시 확인하세요.', 'DFT over 40 mil — check the value unless this is a high-build coating.') : '',
  ].filter(Boolean);

  /* ── ③ 소요량 ── */
  const areaM2 = us ? num(area) / UNIT.ft2PerM2 : num(area);
  const coatRes = rows.map(r => {
    const dft = toUm(num(r.dft));
    const canL = us ? num(r.can) / UNIT.galPerL : num(r.can);
    return coatQuantity(areaM2, { solidsPct: num(r.solids), dftUm: dft, lossPct: num(r.loss), canL, pricePerCan: num(r.price) || 0, thinnerPct: 0 });
  });
  const totL = coatRes.reduce((a, r) => a + (r?.liters ?? 0), 0);
  const totCans = coatRes.reduce((a, r) => a + (r?.cans ?? 0), 0);
  const totCost = coatRes.reduce((a, r) => a + (r?.cost ?? 0), 0);
  const coatName = (n: string) => (n === 'primer' ? L('하도', 'Primer') : n === 'mid' ? L('중도', 'Intermediate') : n === 'topcoat' ? L('상도', 'Topcoat') : n);
  const setRow = (id: number, patch: Partial<CoatRow>) => setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)));
  const addRow = () => setRows(rs => [...rs, { id: Math.max(0, ...rs.map(r => r.id)) + 1, name: rs.length === 1 ? 'topcoat' : rs.length === 2 ? 'mid' : `${L('도장', 'Coat')} ${rs.length + 1}`, solids: '60', dft: us ? '2' : '50', loss: '30', can: us ? '5' : '18', price: '' }]);
  const presetName = (id: string) => ({ brush: L('붓·롤러', 'Brush / roller'), sprayIn: L('스프레이(실내)', 'Spray (indoor)'), sprayOut: L('스프레이(실외)', 'Spray (outdoor)') }[id] ?? id);
  const sendToMix = (liters: number) => {
    setBasis('volume'); setMixBy('total'); setMixAmt(String(Math.round(volOut(liters) * 100) / 100)); setMeasure('cup');
    goTab('mix');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const sendFilmToCoverage = () => {
    if (!filmOk) return;
    const dftUm = filmMode === 'toWft' ? toUm(fv) : filmUm;
    setRows(rs => rs.map((r, i) => (i === 0 ? { ...r, solids: String(so), dft: us ? String(Math.round(fromUm(dftUm) * 10) / 10) : String(Math.round(dftUm)) } : r)));
    goTab('coverage');
  };

  /* ── ④ 혼합비 ── */
  const partsN = parts.map(num);
  const mix = mixAmounts({ parts: partsN.map(p => (Number.isFinite(p) ? p : 0)), by: mixBy, amount: num(mixAmt) });
  const mU = basis === 'weight' ? (us ? 'lb' : 'kg') : vU;
  const measU = measure === 'scale' ? (us ? 'lb' : 'kg') : vU;
  const needSg = (basis === 'weight') !== (measure === 'scale');
  const sgN = sg.map(num);
  // 비율 기준 단위 → 계량 단위
  const toMeasure = (amt: number, k: number) => {
    if (!needSg) return amt;
    const g = sgN[k];
    if (!(g > 0)) return NaN;
    // 미국 단위: lb ↔ gal 는 kg ↔ L 를 거쳐 바꾼다
    if (basis === 'weight') { const kgV = us ? amt / UNIT.lbPerKg : amt; const l = kgV / g; return us ? l * UNIT.galPerL : l; }
    const lV = us ? amt / UNIT.galPerL : amt; const kgV = lV * g; return us ? kgV * UNIT.lbPerKg : kgV;
  };
  const compName = [L('주제', 'Base'), L('경화제', 'Hardener'), L('시너', 'Thinner')];
  const measured = mix ? mix.map((a, k) => toMeasure(a, k)) : null;
  const packN = packs.map(num);
  const sets = mix && packN[0] > 0 && packN[1] > 0 ? Math.ceil(Math.max(mix[0] / packN[0], mix[1] / packN[1]) - 1e-9) : 0;
  const potMin = num(potLife);
  const potLeftMs = mixStart != null && potMin > 0 ? mixStart + potMin * 60_000 - now : null;
  const mmss = (ms: number) => { const t = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

  /* ── 재도장 ── */
  const addRecoat = () => {
    const finished = rcAt ? new Date(rcAt) : new Date();
    const minH = num(rcMin), maxH = num(rcMax);
    if (!(minH >= 0) || !recoatWindow(finished, minH, Number.isFinite(maxH) ? maxH : null)) return;
    const next = [...recoats, { id: Date.now(), label: rcLabel.trim() || `${L('도장', 'Coat')} ${recoats.length + 1}`, finishedAt: finished.toISOString(), minH, maxH: Number.isFinite(maxH) && maxH > minH ? maxH : null }];
    setRecoats(next); writeJson(RECOAT_KEY, next);
    setRcLabel(''); setRcAt('');
  };
  const delRecoat = (id: number) => { const next = recoats.filter(r => r.id !== id); setRecoats(next); writeJson(RECOAT_KEY, next); };
  const whenText = (d: Date) => {
    const p = (n: number) => String(n).padStart(2, '0');
    const today = new Date(now);
    const sameDay = d.toDateString() === today.toDateString();
    return `${sameDay ? L('오늘', 'today') : `${d.getMonth() + 1}/${d.getDate()}`} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  const inText = (ms: number) => {
    const m = Math.round(Math.abs(ms) / 60000), h = Math.floor(m / 60), mm = m % 60;
    const t = h ? L(`${h}시간 ${mm}분`, `${h} h ${mm} min`) : L(`${mm}분`, `${mm} min`);
    return ms >= 0 ? L(`${t} 뒤`, `in ${t}`) : L(`${t} 지남`, `${t} ago`);
  };

  const field = (id: string, label: string, value: string, set: (v: string) => void, unit: string, opts: { minus?: boolean; hint?: string; placeholder?: string } = {}) => (
    <div className={ui.field}>
      <label className={ui.label} htmlFor={id}>{label}</label>
      <div className={ui.inputGroup}>
        <input id={id} className={`${ui.input} ${ui.inputLg}`} inputMode="decimal" value={value} placeholder={opts.placeholder}
          onChange={e => set(dec(e.target.value, opts.minus))} />
        <span className={ui.unit}>{unit}</span>
      </div>
      {opts.hint && <p className={ui.hint}>{opts.hint}</p>}
    </div>
  );
  const chip = <T extends string>(cur: T, val: T, set: (v: T) => void, label: string) => (
    <button key={val} type="button" aria-pressed={cur === val} className={`${ui.chip} ${cur === val ? ui.chipActive : ''}`} onClick={() => set(val)}>{label}</button>
  );

  const titleStr = L('도장 계산기', 'Paint Calculator');
  const descStr = L('이슬점 도장 판정 · 도막 두께(WFT↔DFT) · 도료 소요량 · 2액형 혼합비를 한 페이지에서 계산합니다.', 'Dew point check, WFT ↔ DFT, paint coverage and two-part mixing ratio in one page.');

  const TABS: PaintTab[] = ['dew', 'film', 'coverage', 'mix'];

  return (
    <div className={s.container}>
      <NavigationActions />
      <ToolHeader icon={<PaintRoller />} title={titleStr} subtitle={descStr} />

      <div className={`${ui.chips} ${s.units}`} role="group" aria-label={L('단위', 'Units')}>
        {chip(units, 'metric', switchUnits, L('미터법 (℃ · µm · ㎡ · L)', 'Metric (℃ · µm · m² · L)'))}
        {chip(units, 'us', switchUnits, L('미국 단위 (℉ · mil · ft² · gal)', 'US (℉ · mil · ft² · gal)'))}
      </div>

      <div className={`${ui.segmented} ${s.tabs}`} role="tablist" aria-label={L('계산 종류', 'Calculator')}>
        {TABS.map((t, i) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`${ui.segment} ${tab === t ? ui.segmentActive : ''}`} onClick={() => goTab(t)}>
            <span className={s.tab_num}>{i + 1}</span>{tabName(t)}
          </button>
        ))}
      </div>

      {/* ── ① 이슬점 ── */}
      {tab === 'dew' && (
        <>
          <section className={`${ui.card} ${s.card}`}>
            <h2 className={ui.cardTitle}>{L('지금 칠해도 되나요?', 'Can you paint right now?')}</h2>
            <div className={s.grid3}>
              {field('pc-temp', L('기온', 'Air temperature'), temp, setTemp, tU, { minus: true })}
              {field('pc-rh', L('상대습도', 'Relative humidity'), rh, setRh, '%')}
              {field('pc-surf', L('강판 표면온도', 'Steel surface temperature'), surf, setSurf, tU, { minus: true, placeholder: L('측정값', 'measured') })}
            </div>
            <details className={s.more}>
              <summary>{L(`판정 기준 바꾸기 (지금: 표면 − 이슬점 ≥ ${margin}${dU}, 습도 ≤ ${rhMax}%)`, `Change the limits (now: surface − dew point ≥ ${margin}${dU}, RH ≤ ${rhMax} %)`)}</summary>
              <div className={s.grid2}>
                {field('pc-margin', L('표면온도 − 이슬점 최소', 'Minimum surface − dew point'), margin, setMargin, dU)}
                {field('pc-rhmax', L('상대습도 최대', 'Maximum relative humidity'), rhMax, setRhMax, '%')}
              </div>
              <p className={ui.hint}>{L('제품 데이터시트나 시방서 기준이 다르면 그 값으로 바꾸세요. 기본값은 ISO 8502-4와 업계 관행(3℃, 85%)입니다.', 'Use the product data sheet or specification if it differs. Defaults follow common practice: 5 ℉ (3 ℃) above the dew point and 85 % RH.')}</p>
            </details>
          </section>

          <section className={`${ui.card} ${s.card}`} aria-live="polite">
            {dewErr && <div className={`${ui.notice} ${ui.amber}`}>{dewErr}</div>}
            {!dewErr && !dew && <p className={ui.hint}>{L('기온과 습도를 넣으면 바로 판정합니다.', 'Enter air temperature and humidity.')}</p>}
            {dew && (
              <>
                <div className={`${s.verdict} ${s[`v_${dew.verdict}`]}`}>
                  <span className={s.verdict_icon} aria-hidden="true">{verdictIcon(dew.verdict)}</span>
                  <div>
                    <div className={s.verdict_text}>{verdictText(dew.verdict)}</div>
                    {dew.reasons.map(r => <div key={r} className={s.verdict_reason}>{reasonText(r)}</div>)}
                  </div>
                </div>
                <div className={s.stats}>
                  <div className={s.stat}><div className={s.stat_num}>{nf(fromC(dew.dewPointC))}{tU}</div><div className={s.stat_label}>{L('이슬점 (결로 시작 온도)', 'Dew point')}</div></div>
                  <div className={s.stat}><div className={s.stat_num}>{nf(us ? (dew.spreadC * 9) / 5 : dew.spreadC)}{dU}</div><div className={s.stat_label}>{L('표면온도 − 이슬점', 'Surface − dew point')}</div></div>
                  <div className={s.stat}><div className={s.stat_num}>{nf(fromC(dew.minSurfaceC))}{tU}</div><div className={s.stat_label}>{L('도장 가능 최소 표면온도', 'Lowest surface temp to paint')}</div></div>
                  <div className={s.stat}><div className={s.stat_num}>{nf(dew.maxRhNow, 0)}%</div><div className={s.stat_label}>{L('지금 표면온도에서 허용 최대 습도', 'Highest RH at this surface temp')}</div></div>
                </div>
                {!dew.surfaceMeasured && <div className={`${ui.notice} ${ui.amber}`}>{L('표면온도를 비워서 기온으로 대신 계산했습니다. 강판은 밤사이 기온보다 차가워지는 일이 많아요. 접촉식 표면온도계로 재면 더 정확합니다.', 'No surface temperature, so air temperature was used. Steel is often colder than the air, especially in the morning — measure it with a contact thermometer.')}</div>}
                {dew.belowZero && <div className={`${ui.notice} ${ui.blue}`}>{L('기온이 0℃ 아래면 실제로는 이슬 대신 서리가 생기며(서리점), 이 값과 조금 다를 수 있습니다. 대부분의 도료는 저온 도장 한계가 있으니 데이터시트를 확인하세요.', 'Below freezing, moisture forms frost (frost point), which differs slightly. Most coatings also have a minimum application temperature — check the data sheet.')}</div>}
                {tempGap && <div className={`${ui.notice} ${ui.amber}`}>{L('표면온도와 기온이 20℃ 이상 차이 납니다. 측정값을 다시 확인하세요.', 'Surface and air differ by more than 36 ℉ (20 ℃). Check the readings.')}</div>}
                <div className={s.btn_row}>
                  <button type="button" className={`${ui.button} ${ui.primary}`} onClick={addLog}><ClipboardList size={16} />{L('측정값 기록', 'Log this reading')}</button>
                  <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => copy(`[${L('도장 전 결로 확인', 'Pre-painting dew point check')}]\n${logLine({ at: new Date().toISOString(), t: toC(tN), rh: rhN, s: dew.surfaceMeasured ? dew.surfaceC : null, dp: dew.dewPointC, spread: dew.spreadC, verdict: dew.verdict, units })}`)}><Copy size={16} />{copied || L('결과 복사', 'Copy')}</button>
                </div>
                <Basis label={L('계산 근거 보기', 'Show the calculation')}>
                  <p>{L('Magnus 근사식 (a = 17.62, b = 243.12℃)', 'Magnus formula (a = 17.62, b = 243.12 ℃)')}</p>
                  <p>γ = ln(RH/100) + a·T/(b+T) = ln({rhN}/100) + 17.62×{nf(toC(tN), 1)}/(243.12+{nf(toC(tN), 1)}) = {(Math.log(rhN / 100) + (17.62 * toC(tN)) / (243.12 + toC(tN))).toFixed(4)}</p>
                  <p>{L('이슬점', 'Dew point')} = b·γ/(a−γ) = <strong>{nf(dew.dewPointC, 2)}℃</strong>{us && ` = ${nf(cToF(dew.dewPointC), 1)}℉`}</p>
                  <p>{L('표면', 'Surface')} {nf(dew.surfaceC, 1)}℃ − {nf(dew.dewPointC, 1)}℃ = {nf(dew.spreadC, 1)}℃ {us && `(${nf((dew.spreadC * 9) / 5, 1)}℉)`}</p>
                </Basis>
              </>
            )}
          </section>

          {log.length > 0 && (
            <section className={`${ui.card} ${s.card}`}>
              <h2 className={ui.cardTitle}>{L(`측정 기록 (${log.length}건)`, `Readings (${log.length})`)}</h2>
              <ul className={s.log}>{log.map(e => <li key={e.at} className={s[`log_${e.verdict}`]}>{logLine(e)}</li>)}</ul>
              <div className={s.btn_row}>
                <button type="button" className={`${ui.button} ${ui.secondary} ${ui.sm}`} onClick={() => copy(log.map(logLine).reverse().join('\n'))}><Copy size={14} />{L('기록 전체 복사', 'Copy all')}</button>
                <button type="button" className={`${ui.button} ${ui.secondary} ${ui.sm}`} onClick={() => { setLog([]); writeJson(LOG_KEY, []); }}><Trash2 size={14} />{L('기록 지우기', 'Clear')}</button>
              </div>
              <p className={ui.hint}>{L('기록은 이 브라우저에만 저장됩니다. 도장 검사 일지에 옮겨 적거나 메신저로 보내세요.', 'Readings are saved in this browser only. Copy them into your inspection log or a message.')}</p>
            </section>
          )}
        </>
      )}

      {/* ── ② 도막 두께 ── */}
      {tab === 'film' && (
        <>
          <section className={`${ui.card} ${s.card}`}>
            <h2 className={ui.cardTitle}>{L('젖은 도막(WFT) ↔ 건조 도막(DFT)', 'Wet film (WFT) ↔ dry film (DFT)')}</h2>
            <ul className={s.terms}>
              <li><strong>WFT</strong> — {L('칠한 직후 젖은 상태의 두께 (습막 게이지로 잼)', 'thickness right after application, read with a wet film gauge')}</li>
              <li><strong>DFT</strong> — {L('마른 뒤 남는 두께 (시방서에 적힌 목표 두께)', 'thickness after drying, the figure in the specification')}</li>
              <li><strong>{L('부피 고형분', 'Volume solids')}</strong> — {L('도료 중 마른 뒤 남는 부피 비율. 제품 데이터시트의 Volume Solids', 'the share of the paint that stays after drying, from the data sheet')}</li>
            </ul>
            <div className={ui.chips}>
              {chip(filmMode, 'toWft', setFilmMode, L('목표 DFT → 칠할 WFT', 'Target DFT → WFT to apply'))}
              {chip(filmMode, 'toDft', setFilmMode, L('측정 WFT → 예상 DFT', 'Measured WFT → expected DFT'))}
            </div>
            <div className={s.grid3}>
              {field('pc-film', filmMode === 'toWft' ? L('목표 DFT', 'Target DFT') : L('측정 WFT', 'Measured WFT'), filmVal, setFilmVal, thU)}
              {field('pc-solids', L('부피 고형분', 'Volume solids'), solids, setSolids, '%')}
              {field('pc-thinner', L('희석률 (시너)', 'Thinner added'), thinner, setThinner, '%', { hint: L('도료 부피 대비. 안 넣으면 0', 'by volume of paint; 0 if none') })}
            </div>
          </section>
          <section className={`${ui.card} ${s.card}`} aria-live="polite">
            {filmErr && <div className={`${ui.notice} ${ui.amber}`}>{filmErr}</div>}
            {!filmErr && !filmOk && <p className={ui.hint}>{L('두께와 고형분을 넣으세요.', 'Enter a thickness and the volume solids.')}</p>}
            {filmOk && (
              <>
                <div className={`${ui.result} ${s.hero}`}>
                  <div className={ui.resultLabel}>{filmMode === 'toWft' ? L('습막 게이지 목표값 (WFT)', 'Wet film gauge target (WFT)') : L('마른 뒤 예상 두께 (DFT)', 'Expected dry film (DFT)')}</div>
                  <div className={ui.resultValue}>{thFmt(filmUm)}<span className={s.hero_unit}>{thU}</span></div>
                  <div className={s.hero_sub}>{us ? `${nf(Math.round(filmUm), 0)} µm` : `${nf(filmUm / UNIT.umPerMil, 1)} mil`} · {L('희석 후 고형분', 'Solids after thinning')} {nf(thinnedSolids(so, th), 1)}%</div>
                </div>
                {th > 0 && <div className={`${ui.notice} ${ui.blue}`}>{L('희석할수록 같은 DFT를 내려면 더 두껍게 칠해야 합니다. 희석률 상한은 제품 데이터시트를 따르세요.', 'The more you thin, the thicker you must apply for the same DFT. Follow the data sheet limit for thinning.')}</div>}
                {filmWarn.map(w => <div key={w} className={`${ui.notice} ${ui.amber}`}>{w}</div>)}
                <div className={s.btn_row}>
                  <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={sendFilmToCoverage}><ArrowRight size={16} />{L('이 두께로 소요량 계산', 'Use for coverage')}</button>
                </div>
                <Basis label={L('계산 근거 보기', 'Show the calculation')}>
                  {filmMode === 'toWft'
                    ? <p>WFT = DFT × (100 + {L('희석률', 'thinner')}) ÷ {L('고형분', 'solids')} = {nf(toUm(fv), 0)} × (100 + {th}) ÷ {so} = <strong>{nf(filmUm, 1)} µm</strong></p>
                    : <p>DFT = WFT × {L('고형분', 'solids')} ÷ (100 + {L('희석률', 'thinner')}) = {nf(toUm(fv), 0)} × {so} ÷ (100 + {th}) = <strong>{nf(filmUm, 1)} µm</strong></p>}
                  <p>1 mil = 25.4 µm</p>
                </Basis>
              </>
            )}
          </section>
        </>
      )}

      {/* ── ③ 소요량 ── */}
      {tab === 'coverage' && (
        <>
          <section className={`${ui.card} ${s.card}`}>
            <h2 className={ui.cardTitle}>{L('도장 면적과 도장 사양', 'Area and coating system')}</h2>
            {field('pc-area', L('도장 면적', 'Area to paint'), area, v => { setArea(v); setAreaFromMetal(false); }, aU)}
            {areaFromMetal && initialArea != null && <p className={s.from_note}>{L(`금속 중량 계산기에서 가져온 면적: ${initialArea}㎡`, `Area from the Metal Weight Calculator: ${initialArea} m² (${nf(initialArea * UNIT.ft2PerM2, 1)} ft²)`)}</p>}
            <p className={ui.hint}><Link href="/utilities/utility/metal-weight-calc" className={s.link}>{L('형강·파이프·철판 면적 계산하기 →', 'Work out the area of beams, pipe and plate →')}</Link></p>
            {rows.map((r, i) => {
              const res = coatRes[i];
              return (
                <div key={r.id} className={s.coat}>
                  <div className={s.coat_head}>
                    <input className={`${ui.input} ${s.coat_name}`} value={coatName(r.name)} aria-label={L('구분 이름', 'Coat name')}
                      onChange={e => setRow(r.id, { name: e.target.value })} />
                    <button type="button" className={s.del} onClick={() => setRows(rs => rs.filter(x => x.id !== r.id))} disabled={rows.length === 1} aria-label={L('이 줄 삭제', 'Remove')}><Trash2 size={16} /></button>
                  </div>
                  <div className={s.grid3}>
                    {field(`pc-so-${r.id}`, L('부피 고형분', 'Volume solids'), r.solids, v => setRow(r.id, { solids: v }), '%')}
                    {field(`pc-dft-${r.id}`, L('목표 DFT', 'Target DFT'), r.dft, v => setRow(r.id, { dft: v }), thU)}
                    {field(`pc-loss-${r.id}`, L('손실률', 'Loss'), r.loss, v => setRow(r.id, { loss: v }), '%')}
                  </div>
                  <div className={ui.chips}>
                    {LOSS_PRESETS.map(p => (
                      <button key={p.id} type="button" aria-pressed={num(r.loss) === p.pct} className={`${ui.chip} ${num(r.loss) === p.pct ? ui.chipActive : ''}`} onClick={() => setRow(r.id, { loss: String(p.pct) })}>
                        {presetName(p.id)} {p.pct}%
                      </button>
                    ))}
                  </div>
                  <div className={s.grid2}>
                    <div className={ui.field}>
                      <label className={ui.label} htmlFor={`pc-can-${r.id}`}>{L('포장 단위 (2액형은 세트 용량)', 'Can size (set size for two-part)')}</label>
                      <div className={ui.inputGroup}>
                        <input id={`pc-can-${r.id}`} className={ui.input} inputMode="decimal" value={r.can} onChange={e => setRow(r.id, { can: dec(e.target.value) })} />
                        <span className={ui.unit}>{vU}</span>
                      </div>
                      <div className={ui.chips}>{(us ? ['1', '5'] : ['4', '16', '18', '20']).map(c => (
                        <button key={c} type="button" aria-pressed={r.can === c} className={`${ui.chip} ${r.can === c ? ui.chipActive : ''}`} onClick={() => setRow(r.id, { can: c })}>{c}{vU}</button>
                      ))}</div>
                    </div>
                    {field(`pc-price-${r.id}`, L('통 단가 (선택)', 'Price per can (optional)'), r.price, v => setRow(r.id, { price: v }), isKo ? '원' : '$')}
                  </div>
                  {res ? (
                    <div className={s.coat_res}>
                      <span>{L('이론', 'Theoretical')} <strong>{nf(rateOut(res.theoreticalM2PerL), us ? 0 : 1)}</strong> {rateU}</span>
                      <span>{L('실제', 'Practical')} <strong>{nf(rateOut(res.practicalM2PerL), us ? 0 : 1)}</strong> {rateU}</span>
                      <span>{L('필요량', 'Needed')} <strong>{nf(volOut(res.liters))}</strong> {vU}</span>
                      <span className={s.cans}>{L(`${res.cans}통`, `${res.cans} can${res.cans === 1 ? '' : 's'}`)}</span>
                      <span>{L('잔량', 'Left over')} {nf(volOut(res.leftoverL))} {vU}</span>
                      {res.cost > 0 && <span>{money(res.cost)}</span>}
                      <button type="button" className={`${ui.button} ${ui.secondary} ${ui.sm}`} onClick={() => sendToMix(res.liters)}><ArrowRight size={14} />{L('2액형이면 혼합비 계산', 'Two-part? Work out the mix')}</button>
                    </div>
                  ) : <p className={ui.hint}>{L('면적·고형분·DFT·포장 단위를 넣으면 계산합니다. 손실률은 0~99%.', 'Enter area, solids, DFT and can size. Loss must be 0–99 %.')}</p>}
                </div>
              );
            })}
            <button type="button" className={`${ui.button} ${ui.secondary} ${ui.sm} ${s.self_start}`} onClick={addRow}><Plus size={14} />{L('도장 횟수 추가 (하도·중도·상도)', 'Add a coat')}</button>
            <p className={ui.hint}>{L('손실률 참고값은 도료사 Resene의 공개 기준(실제 도포율 = 이론의 붓·롤러 90%, 실내 스프레이 80%, 실외 스프레이 70%)입니다. 바람, 형강 모서리·볼트처럼 복잡한 형상, 블라스팅으로 거친 표면은 손실률을 더하세요. 현장 실적이 있으면 그 값이 가장 정확합니다.', 'Loss presets follow Resene’s published guidance (practical rate = 90 % of theoretical for brush/roller, 80 % for interior spray, 70 % for exterior spray). Add more for wind, complex shapes such as beam edges and bolts, and blasted rough surfaces. Your own job records are the best figure.')}</p>
          </section>

          {totL > 0 && (
            <section className={`${ui.card} ${s.card}`} aria-live="polite">
              <div className={`${ui.result} ${s.hero}`}>
                <div className={ui.resultLabel}>{L('전체 도료', 'Total paint')}</div>
                <div className={ui.resultValue}>{nf(volOut(totL))}<span className={s.hero_unit}>{vU}</span></div>
                <div className={s.hero_sub}>{L(`모두 ${totCans}통`, `${totCans} cans in all`)}{totCost > 0 && ` · ${money(totCost)}`}</div>
              </div>
              <button type="button" className={`${ui.button} ${ui.secondary} ${s.self_start}`} onClick={() => copy([
                `[${L('도료 소요량', 'Paint quantity')}] ${L('면적', 'Area')} ${area} ${aU}`,
                ...rows.map((r, i) => { const x = coatRes[i]; return x ? `${coatName(r.name)}: ${L('고형분', 'VS')} ${r.solids}% · DFT ${r.dft}${thU} · ${L('손실', 'loss')} ${r.loss}% → ${nf(volOut(x.liters))}${vU}, ${x.cans}${L('통', ' cans')} (${r.can}${vU})${x.cost > 0 ? `, ${money(x.cost)}` : ''}` : ''; }).filter(Boolean),
                `${L('합계', 'Total')}: ${nf(volOut(totL))}${vU}, ${totCans}${L('통', ' cans')}${totCost > 0 ? `, ${money(totCost)}` : ''}`,
                `theutilhub.com/${locale}${PAGE}`,
              ].join('\n'))}><Copy size={16} />{copied || L('결과 복사', 'Copy')}</button>
              <Basis label={L('계산 근거 보기', 'Show the calculation')}>
                <p>{L('이론 도포율(㎡/L) = 10 × 고형분(%) ÷ DFT(µm)', 'Theoretical rate (m²/L) = 10 × volume solids (%) ÷ DFT (µm)')}{us && ` · ${L('미국식', 'US form')}: ft²/gal = 1604 × VS ÷ DFT(mil)`}</p>
                {rows.map((r, i) => { const x = coatRes[i]; return x ? <p key={r.id}>{coatName(r.name)}: 10 × {r.solids} ÷ {nf(toUm(num(r.dft)), 0)} = {nf(x.theoreticalM2PerL, 2)} → × (1 − {r.loss}%) = {nf(x.practicalM2PerL, 2)} ㎡/L → {nf(areaM2, 1)} ÷ {nf(x.practicalM2PerL, 2)} = {nf(x.liters, 1)} L</p> : null; })}
                <p>{L('통 수는 항상 올림합니다.', 'Cans are always rounded up.')}</p>
              </Basis>
            </section>
          )}
        </>
      )}

      {/* ── ④ 혼합비 ── */}
      {tab === 'mix' && (
        <>
          <section className={`${ui.card} ${s.card}`}>
            <h2 className={ui.cardTitle}>{L('주제 : 경화제 (: 시너)', 'Base : hardener (: thinner)')}</h2>
            <div className={s.grid3}>
              {[0, 1, 2].map(k => field(`pc-part-${k}`, `${compName[k]}${k === 2 ? L(' (없으면 비움)', ' (optional)') : ''}`, parts[k], v => setParts(ps => ps.map((p, j) => (j === k ? v : p))), L('비율', 'parts')))}
            </div>
            <div className={s.grid2}>
              <div className={ui.field}>
                <span className={ui.label}>{L('데이터시트의 비율 기준', 'Ratio on the data sheet is by')}</span>
                <div className={ui.chips}>{chip(basis, 'weight', setBasis, L('무게비', 'Weight'))}{chip(basis, 'volume', setBasis, L('부피비', 'Volume'))}</div>
              </div>
              <div className={ui.field}>
                <span className={ui.label}>{L('계량 방법', 'Measuring with')}</span>
                <div className={ui.chips}>{chip(measure, 'scale', setMeasure, L('저울', 'Scale'))}{chip(measure, 'cup', setMeasure, L('계량컵', 'Measuring cup'))}</div>
              </div>
            </div>
            <div className={ui.field}>
              <span className={ui.label}>{L('무엇을 기준으로 계산할까요?', 'Work it out from')}</span>
              <div className={ui.chips}>
                {chip(mixBy, 'total', setMixBy, L('만들 총량', 'Total to mix'))}
                {chip(mixBy, 'base', setMixBy, L('가진 주제 양', 'Base on hand'))}
                {chip(mixBy, 'hardener', setMixBy, L('가진 경화제 양', 'Hardener on hand'))}
              </div>
            </div>
            {field('pc-mixamt', mixBy === 'total' ? L('만들 총량', 'Total to mix') : mixBy === 'base' ? L('주제 양', 'Base amount') : L('경화제 양', 'Hardener amount'), mixAmt, setMixAmt, mU)}
            {needSg && (
              <>
                <div className={`${ui.notice} ${ui.blue}`}>{basis === 'weight' ? L('무게비인데 계량컵으로 재려면 성분별 비중이 필요합니다 (데이터시트의 Specific Gravity / Density).', 'Weight ratio measured by volume needs each component’s specific gravity (from the data sheet).') : L('부피비인데 저울로 재려면 성분별 비중이 필요합니다 (데이터시트의 Specific Gravity / Density).', 'Volume ratio weighed on a scale needs each component’s specific gravity (from the data sheet).')}</div>
                <div className={s.grid3}>
                  {[0, 1, 2].filter(k => k < 2 || num(parts[2]) > 0).map(k => field(`pc-sg-${k}`, `${compName[k]} ${L('비중', 'SG')}`, sg[k], v => setSg(g => g.map((x, j) => (j === k ? v : x))), 'kg/L'))}
                </div>
              </>
            )}
            <details className={s.more}>
              <summary>{L('세트 포장·가사시간 (선택)', 'Kit sizes and pot life (optional)')}</summary>
              <div className={s.grid3}>
                {field('pc-pack0', L('주제 1통', 'Base per kit'), packs[0], v => setPacks(p => [v, p[1]]), mU)}
                {field('pc-pack1', L('경화제 1통', 'Hardener per kit'), packs[1], v => setPacks(p => [p[0], v]), mU)}
                {field('pc-pot', L('가사시간', 'Pot life'), potLife, setPotLife, L('분', 'min'), { hint: L('섞은 뒤 쓸 수 있는 시간 (데이터시트)', 'usable time after mixing (data sheet)') })}
              </div>
            </details>
          </section>

          <section className={`${ui.card} ${s.card}`} aria-live="polite">
            {!mix ? <p className={ui.hint}>{L('주제·경화제 비율과 양을 넣으세요.', 'Enter the ratio and an amount.')}</p> : (
              <>
                <div className={s.mix_list}>
                  {mix.map((a, k) => (
                    <div key={k} className={s.mix_row}>
                      <span className={s.mix_name}>{compName[k]}</span>
                      <strong className={s.mix_val}>{Number.isFinite(measured![k]) ? `${nf(measured![k], 2)} ${measU}` : L('비중 필요', 'needs SG')}</strong>
                      {needSg && <span className={s.mix_sub}>({nf(a, 2)} {mU})</span>}
                    </div>
                  ))}
                  <div className={`${s.mix_row} ${s.mix_total}`}>
                    <span className={s.mix_name}>{L('합계', 'Total')}</span>
                    <strong className={s.mix_val}>{measured!.every(Number.isFinite) ? `${nf(measured!.reduce((x, y) => x + y, 0), 2)} ${measU}` : '-'}</strong>
                  </div>
                </div>
                {measure === 'scale' && measured!.every(Number.isFinite) && (
                  <ol className={s.steps}>
                    <li>{L('빈 통을 저울에 올리고 0으로 맞춥니다.', 'Put the empty pail on the scale and zero it.')}</li>
                    {measured!.map((_, k) => (
                      <li key={k}>{L(`${compName[k]}를 부어 저울 눈금을 ${nf(measured!.slice(0, k + 1).reduce((x, y) => x + y, 0), 2)} ${measU}에 맞춥니다`, `Add ${compName[k].toLowerCase()} until the scale reads ${nf(measured!.slice(0, k + 1).reduce((x, y) => x + y, 0), 2)} ${measU}`)}</li>
                    ))}
                  </ol>
                )}
                {sets > 0 && <div className={`${ui.notice} ${ui.blue}`}>{L(`세트 ${sets}개가 필요합니다 (주제 ${packs[0]}${mU} + 경화제 ${packs[1]}${mU} 기준).`, `You need ${sets} kit${sets === 1 ? '' : 's'} (${packs[0]} ${mU} base + ${packs[1]} ${mU} hardener).`)}</div>}
                {potMin > 0 && (
                  <div className={`${s.pot} ${potLeftMs != null && potLeftMs <= 10 * 60_000 ? s.pot_warn : ''}`}>
                    {mixStart == null ? (
                      <button type="button" className={`${ui.button} ${ui.primary}`} onClick={() => { setMixStart(Date.now()); setNow(Date.now()); }}><Timer size={16} />{L(`섞기 시작 — 가사시간 ${potMin}분 타이머`, `Start mixing — ${potMin} min pot-life timer`)}</button>
                    ) : (
                      <>
                        <div className={s.pot_time}>{potLeftMs! > 0 ? mmss(potLeftMs!) : L('가사시간 끝', 'Pot life over')}</div>
                        <div className={s.pot_label}>{potLeftMs! > 0 ? (potLeftMs! <= 10 * 60_000 ? L('10분도 안 남았어요 — 남은 도료를 빨리 쓰세요', 'Less than 10 minutes left') : L('남은 가사시간', 'Pot life left')) : L('남은 도료는 쓰지 마세요', 'Do not use the remaining mix')}</div>
                        <button type="button" className={`${ui.button} ${ui.secondary} ${ui.sm}`} onClick={() => setMixStart(null)}>{L('타이머 끄기', 'Stop timer')}</button>
                      </>
                    )}
                    <p className={ui.hint}>{L('이 화면을 열어 둔 동안만 움직입니다. 가사시간은 온도가 높을수록 짧아지니 데이터시트의 온도별 값을 쓰세요.', 'Runs only while this page is open. Pot life gets shorter in heat — use the data sheet value for your temperature.')}</p>
                  </div>
                )}
                <Basis label={L('계산 근거 보기', 'Show the calculation')}>
                  <p>{L('성분량 = 총량 × (그 성분 비율 ÷ 비율 합)', 'Component = total × (its parts ÷ sum of parts)')}</p>
                  <p>{L('비율 합', 'Sum of parts')} = {partsN.filter((p, k) => k < 2 || p > 0).join(' + ')} = {partsN.filter((p, k) => k < 2 || p > 0).reduce((a, b) => a + b, 0)}</p>
                  {needSg && <p>{L('무게 = 부피 × 비중', 'Weight = volume × specific gravity')}</p>}
                </Basis>
              </>
            )}
          </section>
        </>
      )}

      {/* ── 재도장 시각 (모든 탭 공통) ── */}
      <section className={`${ui.card} ${s.card}`}>
        <h2 className={ui.cardTitle}>{L('재도장 시각 계산', 'Recoat window')}</h2>
        <p className={ui.hint}>{L('다음 코팅을 언제부터, 언제까지 할 수 있는지 적어 둡니다. 간격은 제품·온도마다 달라서 데이터시트 값을 넣어야 합니다.', 'Note when the next coat can go on. Intervals depend on the product and temperature, so enter the data sheet values.')}</p>
        <div className={s.grid2}>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="pc-rc-label">{L('부위·블록 (선택)', 'Area or block (optional)')}</label>
            <input id="pc-rc-label" className={ui.input} value={rcLabel} onChange={e => setRcLabel(e.target.value)} placeholder={L('예: B12 블록 하도', 'e.g. Block B12 primer')} />
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="pc-rc-at">{L('도장 끝난 시각 (비우면 지금)', 'Finished at (blank = now)')}</label>
            <input id="pc-rc-at" type="datetime-local" className={ui.input} value={rcAt} onChange={e => setRcAt(e.target.value)} />
          </div>
          {field('pc-rc-min', L('최소 재도장 간격', 'Minimum recoat interval'), rcMin, setRcMin, L('시간', 'h'))}
          {field('pc-rc-max', L('최대 재도장 간격 (선택)', 'Maximum interval (optional)'), rcMax, setRcMax, L('시간', 'h'))}
        </div>
        <button type="button" className={`${ui.button} ${ui.primary} ${s.self_start}`} onClick={addRecoat} disabled={!(num(rcMin) >= 0)}><Plus size={16} />{L('목록에 추가', 'Add')}</button>
        {recoats.length > 0 && (
          <ul className={s.recoat}>
            {recoats.map(r => {
              const w = recoatWindow(new Date(r.finishedAt), r.minH, r.maxH)!;
              const toE = w.earliest.getTime() - now;
              const toL = w.latest ? w.latest.getTime() - now : null;
              const state = toE > 0 ? 'wait' : toL != null && toL < 0 ? 'over' : 'ready';
              return (
                <li key={r.id} className={s[`rc_${state}`]}>
                  <div className={s.rc_head}><strong>{r.label}</strong><button type="button" className={s.del} onClick={() => delRecoat(r.id)} aria-label={L('삭제', 'Remove')}><Trash2 size={14} /></button></div>
                  <div>{L('다음 코팅 가능', 'Next coat from')}: <strong>{whenText(w.earliest)}</strong> {L('이후', '')} · {inText(toE)}</div>
                  {w.latest && <div>{L('최대 간격 초과', 'Maximum interval ends')}: <strong>{whenText(w.latest)}</strong> · {inText(toL!)}</div>}
                  <div className={s.rc_state}>{state === 'wait' ? L('⏳ 아직 이릅니다', '⏳ Too early') : state === 'ready' ? L('✓ 지금 칠할 수 있습니다', '✓ Ready for the next coat') : L('✕ 최대 간격을 넘었습니다 — 표면 처리(샌딩 등)를 데이터시트대로 하세요', '✕ Past the maximum interval — prepare the surface as the data sheet says')}</div>
                </li>
              );
            })}
          </ul>
        )}
        <p className={ui.hint}>{L('목록은 이 브라우저에 저장됩니다. 휴대폰 알림은 보내지 않으니 시각을 꼭 확인하세요.', 'The list is saved in this browser. No phone notifications are sent, so check the times yourself.')}</p>
      </section>

      <p className={s.disclaimer}>{L('결과는 참고용입니다. 도료 제품 데이터시트와 시방서·감리 기준을 우선하세요.', 'Results are a guide. The product data sheet and the project specification take priority.')}</p>

      <ShareBar title={titleStr} description={descStr} />
      <RelatedTools toolId="utilities/utility/paint-calc" />
      {seo}
    </div>
  );
}
