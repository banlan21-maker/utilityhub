'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';
import { Copy } from 'lucide-react';
import NavigationActions from '@/app/components/NavigationActions';
import RelatedTools from '@/app/components/RelatedTools';
import ShareBar from '@/app/components/ShareBar';
import { ui } from '@/app/components/ui';
import {
  offset, saddle3, saddle4, stub90, rollingDepth, factors,
  OFFSET_ANGLES, TAKE_UP_IN, SADDLE3, offsetMultiplier, shrinkPerUnit,
  type Basis, type Saddle3Type, type BendMark, type Fail,
} from '@/lib/conduitBend';
import { inchFrac, ftIn, parseInches } from '@/lib/inchFormat';
import { MarkLayout, BentShape } from './BendDiagram';
import s from './conduit-bend-calc.module.css';

// 계산 규칙은 src/lib/conduitBend.ts. 여기는 입력·단위·그림·작업 순서 문장만.

type Units = 'in' | 'mm';
type Tab = 'offset' | 'saddle3' | 'saddle4' | 'stub';
const MM = 25.4;
const TABS: Tab[] = ['offset', 'saddle3', 'saddle4', 'stub'];
const CIRCLED = ['①', '②', '③', '④'];

/** 입력 글자 → 숫자 (인치는 12 3/8 · 4' 2 같은 현장 표기도 읽는다) */
const readLen = (raw: string, u: Units) => {
  if (u === 'in') return parseInches(raw);
  const t = raw.trim().replace(/,/g, '');
  return /^\d*\.?\d+$/.test(t) ? Number(t) : NaN;
};
/** 숫자 → 입력칸에 다시 넣을 글자 */
const writeLen = (v: number, u: Units) => {
  if (!Number.isFinite(v)) return '';
  if (u === 'mm') return String(Math.round(v));
  return inchFrac(v).replace('″', '').replace(/\u00a0/g, ' ');
};

/** header·seo 는 page.tsx(서버)에서 만들어 넘긴다 — h1 과 설명이 서버 HTML 에 들어가게 (룰북 1.55) */
export default function ConduitBendClient({ header, seo }: { header?: React.ReactNode; seo?: React.ReactNode }) {
  const locale = useLocale();
  const ko = locale === 'ko';
  const L = (k: string, e: string) => (ko ? k : e);

  const [units, setUnits] = useState<Units>(ko ? 'mm' : 'in');
  const [tab, setTab] = useState<Tab>('offset');
  const [basis, setBasis] = useState<Basis>('chart');
  const [copied, setCopied] = useState('');
  const isIn = units === 'in';

  // 오프셋
  const [depth, setDepth] = useState(ko ? '150' : '6');
  const [angle, setAngle] = useState<number>(30);
  const [dist, setDist] = useState(ko ? '900' : '36');
  const [toward, setToward] = useState(true);
  const [rolling, setRolling] = useState(false);
  const [roll, setRoll] = useState(ko ? '100' : '4');
  // 3점 새들
  const [s3h, setS3h] = useState(ko ? '75' : '3');
  const [s3x, setS3x] = useState(ko ? '750' : '30');
  const [s3type, setS3type] = useState<Saddle3Type>(45);
  // 4점 새들
  const [s4h, setS4h] = useState(ko ? '100' : '4');
  const [s4a, setS4a] = useState<number>(30);
  const [s4x, setS4x] = useState(ko ? '750' : '30');
  const [s4w, setS4w] = useState(ko ? '200' : '8');
  // 90°
  const [size, setSize] = useState<string>(TAKE_UP_IN[0].id);
  const [takeUp, setTakeUp] = useState(ko ? '127' : '5');
  const [stubH, setStubH] = useState(ko ? '250' : '10');
  const [b2b, setB2b] = useState('');

  /** 단위를 바꾸면 넣어 둔 길이를 모두 환산 */
  const switchUnits = (u: Units) => {
    if (u === units) return;
    const conv = (raw: string) => {
      const v = readLen(raw, units);
      return Number.isFinite(v) ? writeLen(u === 'mm' ? v * MM : v / MM, u) : raw;
    };
    for (const [v, set] of [[depth, setDepth], [dist, setDist], [roll, setRoll], [s3h, setS3h], [s3x, setS3x], [s4h, setS4h], [s4x, setS4x], [s4w, setS4w], [takeUp, setTakeUp], [stubH, setStubH], [b2b, setB2b]] as const) {
      set(conv(v));
    }
    setUnits(u);
  };

  const fmt = (v: number) => (isIn ? inchFrac(v) : `${Math.round(v).toLocaleString('en-US')} mm`);
  /** 긴 길이: 인치는 2피트 이상이면 피트·인치도 함께 */
  const fmtLong = (v: number) => (isIn ? (v >= 24 ? `${inchFrac(v)} (${ftIn(v)})` : inchFrac(v)) : `${Math.round(v).toLocaleString('en-US')} mm`);
  const unitLabel = isIn ? 'in' : 'mm';
  const nf = (n: number, d = 3) => n.toLocaleString('en-US', { maximumFractionDigits: d });

  // ── 계산 ──
  const dN = readLen(depth, units), xN = readLen(dist, units), rN = readLen(roll, units);
  const roll2 = rolling && Number.isFinite(rN) && rN > 0 ? rollingDepth(dN, rN) : null;
  const effDepth = roll2 ? roll2.depth : dN;
  const off = offset(effDepth, angle, xN, toward, basis);
  const sd3 = saddle3(readLen(s3h, units), readLen(s3x, units), s3type);
  const sd4 = saddle4(readLen(s4h, units), s4a, readLen(s4x, units), readLen(s4w, units), basis);
  const tuN = readLen(takeUp, units), stN = readLen(stubH, units), bbN = readLen(b2b, units);
  const st = stub90(stN, tuN);

  const failText = (f: Fail, what: Tab) => {
    if (f.reason === 'input') return L('길이와 높이를 0보다 큰 숫자로 넣어 주세요.', 'Enter lengths and heights greater than zero.');
    if (f.reason === 'stub-short') return L(`세운 높이가 벤더 공제값(${fmt(tuN)})보다 짧아 이 벤더로는 만들 수 없습니다. 관을 길게 세운 뒤 잘라 내세요.`, `The stub is shorter than the bender take-up (${fmt(tuN)}), so this bender can't make it. Bend a longer stub and cut it down.`);
    return what === 'saddle3'
      ? L('관 끝에서 장애물까지가 너무 짧아 첫 표시가 관 밖으로 나갑니다. 관을 더 길게 잡고 꺾은 뒤 자르세요.', 'The obstruction is too close to the conduit end — the first mark falls off the conduit. Start with a longer piece and cut it after bending.')
      : L('관 끝에서 장애물까지가 너무 짧아 첫 표시가 관 밖으로 나갑니다. 더 큰 각도(줄어드는 두 꺾임 사이)를 쓰거나 관을 길게 잡고 꺾은 뒤 자르세요.', 'The obstruction is too close to the conduit end — the first mark falls off the conduit. Use a steeper angle (shorter distance between bends) or start with a longer piece and cut it after bending.');
  };

  // ── 화면 조각 ──
  const field = (id: string, label: string, value: string, set: (v: string) => void, opts: { hint?: string; unit?: string; placeholder?: string } = {}) => (
    <div className={ui.field}>
      <label className={ui.label} htmlFor={id}>{label}</label>
      <div className={ui.inputGroup}>
        <input id={id} className={`${ui.input} ${ui.inputLg}`} inputMode={isIn ? 'text' : 'decimal'} value={value} placeholder={opts.placeholder}
          autoComplete="off" onChange={e => set(e.target.value.slice(0, 16))} />
        <span className={ui.unit}>{opts.unit ?? unitLabel}</span>
      </div>
      {opts.hint && <p className={ui.hint}>{opts.hint}</p>}
    </div>
  );
  const chip = <T extends string | number | boolean>(cur: T, val: T, set: (v: T) => void, label: string) => (
    <button key={String(val)} type="button" aria-pressed={cur === val} className={`${ui.chip} ${cur === val ? ui.chipActive : ''}`} onClick={() => set(val)}>{label}</button>
  );
  const tabName = (t: Tab) => ({
    offset: L('오프셋', 'Offset'),
    saddle3: L('3점 새들', '3-point saddle'),
    saddle4: L('4점 새들', '4-point saddle'),
    stub: L('90° 세우기', '90° stub-up'),
  })[t];
  const inchHint = isIn ? L('12 3/8, 12-3/8, 4\' 2 처럼 넣어도 됩니다', 'Type 12 3/8, 12-3/8 or 4\' 2 — fractions are fine') : undefined;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(L('복사했습니다', 'Copied'));
      setTimeout(() => setCopied(''), 1800);
    } catch { /* 권한 없음 */ }
  };

  /** 표시 목록 카드 — 큰 숫자, 맞출 벤더 표시 */
  const alignText = (m: BendMark) => ({
    arrow: L('벤더 화살표(➜)에 맞춤', 'line up with the arrow (➜)'),
    star: L('벤더 별표(★)에 맞춤', 'line up with the star (★)'),
    center: L('벤더 가운데 표시(◆·눈물방울)에 맞춤', 'line up with the center-of-bend mark'),
  })[m.align];
  const markCards = (marks: (BendMark & { from?: string })[]) => (
    <ol className={s.marks}>
      {marks.map((m, i) => (
        <li key={i} className={s.mark_card}>
          <span className={s.mark_no}>{CIRCLED[i]}</span>
          <span className={s.mark_val}>{fmtLong(m.at)}</span>
          <span className={s.mark_sub}>{m.from ?? L('관 끝에서', 'from the end')} · {Math.abs(m.deg)}° · {alignText(m)}</span>
        </li>
      ))}
    </ol>
  );
  const stat = (v: string, label: string) => (
    <div className={s.stat}><div className={s.stat_num}>{v}</div><div className={s.stat_label}>{label}</div></div>
  );
  const steps = (items: string[]) => (
    <div className={s.steps}>
      <h3 className={s.steps_title}>{L('작업 순서', 'Step by step')}</h3>
      <ol>{items.map((t, i) => <li key={i}>{t}</li>)}</ol>
    </div>
  );
  const basisNote = (b: Basis, deg: number) => b === 'chart'
    ? L(`벤더 표 값 사용 (${deg}°: 배수 ${factors(deg).multiplier}, 높이 1당 줄어듦 ${nf(factors(deg).shrinkPer, 4)}) · 정확한 삼각값은 배수 ${nf(offsetMultiplier(deg))}, 줄어듦 ${nf(shrinkPerUnit(deg), 4)}`,
      `Bender chart values (${deg}°: multiplier ${factors(deg).multiplier}, shrink ${nf(factors(deg).shrinkPer, 4)} per inch of offset) · exact trig: ${nf(offsetMultiplier(deg))} and ${nf(shrinkPerUnit(deg), 4)}`)
    : L(`정확한 삼각값 사용: 배수 = 1 ÷ sin ${deg}° = ${nf(offsetMultiplier(deg))}, 줄어듦 = tan(${deg}° ÷ 2) = ${nf(shrinkPerUnit(deg), 4)}`,
      `Exact trig: multiplier = 1 ÷ sin ${deg}° = ${nf(offsetMultiplier(deg))}, shrink = tan(${deg}° ÷ 2) = ${nf(shrinkPerUnit(deg), 4)}`);

  const basisPicker = (
    <details className={s.more}>
      <summary>{L(`배수 기준: ${basis === 'chart' ? '벤더 표 값' : '정확한 삼각값'} (바꾸기)`, `Multiplier basis: ${basis === 'chart' ? 'bender chart' : 'exact trig'} (change)`)}</summary>
      <div className={ui.chips}>
        {chip(basis, 'chart', setBasis, L('벤더 표 값 (6.0 · 2.6 · 2.0 · 1.4 · 1.2)', 'Bender chart (6.0 · 2.6 · 2.0 · 1.4 · 1.2)'))}
        {chip(basis, 'exact', setBasis, L('정확한 삼각값 (1/sin θ)', 'Exact trig (1/sin θ)'))}
      </div>
      <p className={ui.hint}>{L('벤더 몸통에 찍힌 배수·줄어듦은 실제 꺾임 반지름을 감안해 반올림한 값이라 현장에서는 이 값을 씁니다. 정확한 삼각값은 꺾임을 한 점으로 본 값으로, 10°에서 차이가 가장 큽니다(6.0 대 5.76).', 'The multipliers and shrink stamped on a bender are rounded with the real bend radius in mind — that is what most electricians use. Exact trig treats each bend as a sharp point; the gap is largest at 10° (6.0 vs 5.76).')}</p>
    </details>
  );

  const titleStr = L('전선관 벤딩 계산기', 'Conduit Bending Calculator');
  const descStr = L('오프셋·3점 새들·4점 새들·90° 세우기 — 관 끝에서 어디에 표시하고 벤더 어느 표시에 맞출지 바로 알려 줍니다.', 'Offsets, 3- and 4-point saddles and 90° stubs — exactly where to mark the conduit and which bender mark to line up with.');

  return (
    <div className={s.container}>
      <NavigationActions />
      {header}

      <div className={`${ui.chips} ${s.center}`} role="group" aria-label={L('단위', 'Units')}>
        {chip(units, 'in', switchUnits, L('인치 (1/16 분수)', 'Inches (1/16)'))}
        {chip(units, 'mm', switchUnits, 'mm')}
      </div>

      <div className={`${ui.segmented} ${s.tabs}`} role="tablist" aria-label={L('벤딩 종류', 'Bend type')}>
        {TABS.map((t, i) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`${ui.segment} ${tab === t ? ui.segmentActive : ''}`} onClick={() => setTab(t)}>
            <span className={s.tab_num}>{i + 1}</span>{tabName(t)}
          </button>
        ))}
      </div>

      {/* ── 오프셋 ── */}
      {tab === 'offset' && (
        <>
          <section className={`${ui.card} ${s.card}`}>
            <h2 className={ui.cardTitle}>{L('오프셋 — 장애물을 비켜 한 단 올리기', 'Offset — step over an obstruction')}</h2>
            <div className={s.grid2}>
              {field('cb-depth', rolling ? L('세로로 비킬 높이', 'Rise (vertical)') : L('오프셋 높이 (비킬 높이)', 'Offset depth'), depth, setDepth, { hint: inchHint })}
              {field('cb-dist', toward ? L('관 끝 → 장애물 앞면', 'Conduit end → face of obstruction') : L('관 끝 → 오프셋 시작점', 'Conduit end → where the offset starts'), dist, setDist)}
            </div>
            <div className={ui.field}>
              <span className={ui.label}>{L('꺾는 각도', 'Bend angle')}</span>
              <div className={ui.chips}>{OFFSET_ANGLES.map(a => chip(angle, a, setAngle, `${a}°`))}</div>
            </div>
            <div className={ui.field}>
              <span className={ui.label}>{L('재는 방향', 'Measuring')}</span>
              <div className={ui.chips}>
                {chip(toward, true, setToward, L('장애물 쪽으로 (줄어듦 더함)', 'Toward the obstruction (add shrink)'))}
                {chip(toward, false, setToward, L('관 끝 쪽 기준점에서 시작', 'From a fixed start point'))}
              </div>
            </div>
            <label className={s.check}>
              <input type="checkbox" checked={rolling} onChange={e => setRolling(e.target.checked)} />
              {L('옆으로도 같이 비키기 (롤링 오프셋)', 'Also move sideways (rolling offset)')}
            </label>
            {rolling && field('cb-roll', L('옆으로 비킬 거리', 'Roll (sideways)'), roll, setRoll)}
            {basisPicker}
          </section>

          <section className={`${ui.card} ${s.card}`} aria-live="polite">
            {!off.ok ? <div className={`${ui.notice} ${ui.amber}`}>{failText(off, 'offset')}</div> : (
              <>
                {markCards(off.marks)}
                <div className={s.stats}>
                  {stat(fmt(off.between), L('두 표시 사이', 'Between marks'))}
                  {stat(fmt(off.shrink), L('관이 줄어드는 길이', 'Shrink'))}
                  {roll2 && stat(fmt(roll2.depth), L('실제 오프셋 높이 (대각선)', 'True offset (diagonal)'))}
                  {roll2 && stat(`${nf(roll2.rotate, 1)}°`, L('수직에서 관을 돌릴 각도', 'Rotate from vertical'))}
                </div>
                {toward && angle === 10 && effDepth > (isIn ? 6 : 150) && (
                  <div className={`${ui.notice} ${ui.blue}`}>{L('10°는 두 표시 사이가 높이의 6배라 길어집니다. 높이가 크면 22.5°나 30°가 다루기 쉽습니다.', 'At 10° the marks are 6× the offset apart. For a deep offset, 22.5° or 30° is easier to handle.')}</div>
                )}
                <MarkLayout marks={off.marks} fmt={fmt} ko={ko} title={L('① 꺾기 전 — 관에 표시할 곳', '① Before bending — where to mark')} />
                <BentShape kind="offset" marks={off.marks} height={effDepth} obstacleAt={toward ? xN : off.marks[1].at - off.between + off.run} fmt={fmt} ko={ko}
                  title={L('② 꺾은 뒤 모양', '② Finished shape')} />
                {steps([
                  L(`관 끝에서 ${fmtLong(off.marks[0].at)} 에 ①, ${fmtLong(off.marks[1].at)} 에 ②를 관 둘레로 표시합니다.`, `Mark ① at ${fmtLong(off.marks[0].at)} and ② at ${fmtLong(off.marks[1].at)} from the end, all the way around the conduit.`),
                  L(`①을 벤더 화살표에 맞추고 ${angle}° 꺾습니다.`, `Put ① on the bender arrow and bend ${angle}°.`),
                  L('관을 정확히 180° 돌려 두 꺾임이 한 평면에 놓이게 합니다. 조금만 틀어져도 관이 비틀려 바닥에서 뜹니다(도그레그).', 'Spin the conduit exactly 180° so both bends stay in one plane (no dog-leg).'),
                  L(`②를 화살표에 맞추고 같은 ${angle}°로 꺾습니다. 평평한 바닥에 놓고 양쪽 끝이 나란한지 확인합니다.`, `Put ② on the arrow and bend the same ${angle}°. Lay it on a flat floor and check that both ends are parallel.`),
                  ...(roll2
                    ? [L(`롤링: 꺾기는 보통 오프셋과 똑같이 하고(두 꺾임은 한 평면), 설치할 때 완성된 관 전체를 수직에서 비킬 옆 방향으로 ${nf(roll2.rotate, 1)}° 기울여 놓습니다. 그러면 세로 ${fmt(dN)}, 옆 ${fmt(rN)} 만큼 동시에 비킵니다.`,
                      `Rolling offset: bend it exactly like a normal offset (both bends in one plane), then install the finished piece with the offset tilted ${nf(roll2.rotate, 1)}° from vertical toward the side. That covers ${fmt(dN)} of rise and ${fmt(rN)} of roll at once.`)]
                    : []),
                ])}
                <div className={s.btn_row}>
                  <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => copy(
                    `[${L('오프셋', 'Offset')}] ${fmt(effDepth)} @ ${angle}°\n① ${fmtLong(off.marks[0].at)}\n② ${fmtLong(off.marks[1].at)}\n${L('사이', 'Between')} ${fmt(off.between)} · ${L('줄어듦', 'Shrink')} ${fmt(off.shrink)}`,
                  )}><Copy size={16} />{copied || L('표시 위치 복사', 'Copy marks')}</button>
                </div>
                <p className={ui.hint}>{basisNote(off.basis, angle)}</p>
              </>
            )}
          </section>
        </>
      )}

      {/* ── 3점 새들 ── */}
      {tab === 'saddle3' && (
        <>
          <section className={`${ui.card} ${s.card}`}>
            <h2 className={ui.cardTitle}>{L('3점 새들 — 둥근 관·작은 장애물 넘기', '3-point saddle — over a pipe or small obstruction')}</h2>
            <div className={s.grid2}>
              {field('cb-s3h', L('넘을 높이', 'Obstruction height'), s3h, setS3h, { hint: inchHint })}
              {field('cb-s3x', L('관 끝 → 장애물 가운데', 'Conduit end → center of obstruction'), s3x, setS3x)}
            </div>
            <div className={ui.field}>
              <span className={ui.label}>{L('가운데 각도 / 양쪽 각도', 'Center / side bends')}</span>
              <div className={ui.chips}>
                {chip(s3type, 45 as Saddle3Type, setS3type, L('45° / 22.5° (가장 흔함)', '45° / 22.5° (most common)'))}
                {chip(s3type, 60 as Saddle3Type, setS3type, '60° / 30°')}
              </div>
            </div>
          </section>
          <section className={`${ui.card} ${s.card}`} aria-live="polite">
            {!sd3.ok ? <div className={`${ui.notice} ${ui.amber}`}>{failText(sd3, 'saddle3')}</div> : (
              <>
                {markCards(sd3.marks)}
                <div className={s.stats}>
                  {stat(fmt(sd3.side), L('가운데 → 양쪽 표시', 'Center → each side mark'))}
                  {stat(fmt(sd3.shrinkToCenter), L('가운데 표시에 더한 줄어듦', 'Shrink added to center'))}
                  {stat(fmt(sd3.shrinkTotal), L('새들 전체로 줄어드는 길이', 'Total shrink'))}
                </div>
                <MarkLayout marks={sd3.marks} fmt={fmt} ko={ko} title={L('① 꺾기 전 — 관에 표시할 곳', '① Before bending — where to mark')} />
                <BentShape kind="saddle3" marks={sd3.marks} height={readLen(s3h, units)} obstacleAt={readLen(s3x, units)} fmt={fmt} ko={ko} title={L('② 꺾은 뒤 모양', '② Finished shape')} />
                {steps([
                  L(`가운데 ②를 관 끝에서 ${fmtLong(sd3.center)} 에 표시합니다(장애물 가운데 ${fmt(readLen(s3x, units))} + 줄어듦 ${fmt(sd3.shrinkToCenter)}).`, `Mark the center ② at ${fmtLong(sd3.center)} from the end (center of obstruction + ${fmt(sd3.shrinkToCenter)} shrink).`),
                  L(`②에서 양쪽으로 ${fmt(sd3.side)} 씩 재어 ①과 ③을 표시합니다.`, `Measure ${fmt(sd3.side)} each way from ② and mark ① and ③.`),
                  L(`②를 벤더의 가운데 표시(◆·눈물방울·노치)에 맞추고 ${SADDLE3[s3type].center}° 꺾습니다.`, `Line ② up with the bender's center-of-bend mark (teardrop / notch) and bend ${SADDLE3[s3type].center}°.`),
                  L(`관을 180° 돌려 ①을 화살표에 맞추고 ${SADDLE3[s3type].side}°, 벤더를 반대로 잡고 ③도 ${SADDLE3[s3type].side}° 꺾습니다. 바닥에 놓아 양 끝이 한 줄인지 봅니다.`, `Spin the conduit 180°, put ① on the arrow and bend ${SADDLE3[s3type].side}°, then reverse the bender and bend ③ ${SADDLE3[s3type].side}°. Check on the floor that both ends line up.`),
                ])}
                <div className={s.btn_row}>
                  <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => copy(
                    `[${L('3점 새들', '3-point saddle')}] ${fmt(readLen(s3h, units))} · ${SADDLE3[s3type].center}°/${SADDLE3[s3type].side}°\n${sd3.marks.map((m, i) => `${CIRCLED[i]} ${fmtLong(m.at)}`).join('\n')}`,
                  )}><Copy size={16} />{copied || L('표시 위치 복사', 'Copy marks')}</button>
                </div>
                <p className={ui.hint}>{L(`Klein Tools 새들 표 값: 가운데 ${SADDLE3[s3type].center}°면 양쪽 표시 = 높이 × ${SADDLE3[s3type].mult}, 높이 1당 줄어듦 ${s3type === 45 ? '3/16' : '1/4'}. 가운데 꺾임은 벤더의 가운데 표시를 쓰기 때문에 점 꺾임 계산(×${nf(offsetMultiplier(SADDLE3[s3type].side), 2)})과 조금 다릅니다.`, `Klein Tools saddle chart: ${SADDLE3[s3type].center}° center → side marks at height × ${SADDLE3[s3type].mult}, shrink ${s3type === 45 ? '3/16' : '1/4'} per inch of height. The center bend uses the center-of-bend mark, which is why this differs a little from point-bend trig (×${nf(offsetMultiplier(SADDLE3[s3type].side), 2)}).`)}</p>
              </>
            )}
          </section>
        </>
      )}

      {/* ── 4점 새들 ── */}
      {tab === 'saddle4' && (
        <>
          <section className={`${ui.card} ${s.card}`}>
            <h2 className={ui.cardTitle}>{L('4점 새들 — 넓은 장애물(덕트·보) 넘기', '4-point saddle — over a wide obstruction')}</h2>
            <div className={s.grid3}>
              {field('cb-s4h', L('넘을 높이', 'Obstruction height'), s4h, setS4h, { hint: inchHint })}
              {field('cb-s4x', L('관 끝 → 장애물 앞면', 'Conduit end → near face'), s4x, setS4x)}
              {field('cb-s4w', L('장애물 폭 (관 방향)', 'Obstruction width (along the run)'), s4w, setS4w)}
            </div>
            <div className={ui.field}>
              <span className={ui.label}>{L('꺾는 각도', 'Bend angle')}</span>
              <div className={ui.chips}>{OFFSET_ANGLES.map(a => chip(s4a, a, setS4a, `${a}°`))}</div>
            </div>
            {basisPicker}
          </section>
          <section className={`${ui.card} ${s.card}`} aria-live="polite">
            {!sd4.ok ? <div className={`${ui.notice} ${ui.amber}`}>{failText(sd4, 'saddle4')}</div> : (
              <>
                {markCards(sd4.marks)}
                <div className={s.stats}>
                  {stat(fmt(sd4.between), L('①↔② · ③↔④ 사이', '①↔② and ③↔④'))}
                  {stat(fmt(readLen(s4w, units)), L('②↔③ 사이 (장애물 폭)', '②↔③ (obstruction width)'))}
                  {stat(fmt(sd4.shrinkTotal), L('새들 전체로 줄어드는 길이', 'Total shrink'))}
                </div>
                <MarkLayout marks={sd4.marks} fmt={fmt} ko={ko} title={L('① 꺾기 전 — 관에 표시할 곳', '① Before bending — where to mark')} />
                <BentShape kind="saddle4" marks={sd4.marks} height={readLen(s4h, units)} obstacleAt={readLen(s4x, units)} width={readLen(s4w, units)} fmt={fmt} ko={ko} title={L('② 꺾은 뒤 모양', '② Finished shape')} />
                {steps([
                  L(`관 끝에서 ①~④를 ${sd4.marks.map(m => fmtLong(m.at)).join(', ')} 에 표시합니다.`, `Mark ①–④ at ${sd4.marks.map(m => fmtLong(m.at)).join(', ')} from the end.`),
                  L(`①을 화살표에 맞추고 ${s4a}° 꺾고, 관을 180° 돌려 ②를 화살표에 맞춰 ${s4a}° — 첫 오프셋 완성.`, `Bend ① at the arrow to ${s4a}°, spin 180° and bend ② at the arrow to ${s4a}° — first offset done.`),
                  L(`③을 화살표에 맞추고 ${s4a}° 꺾은 뒤, 관을 180° 돌려 ④를 화살표에 맞춰 ${s4a}° 꺾어 내려옵니다(두 번째 오프셋). 관이 길어 다루기 힘들면 관을 뒤집어 반대쪽 끝에서 끼워도 됩니다.`, `Put ③ on the arrow and bend ${s4a}°, then spin 180° and bend ④ at the arrow to ${s4a}° to come back down (the second offset). If the stick is awkward, you can flip it end for end and work from the other end.`),
                  L('바닥에 놓고 네 꺾임이 한 평면에 있는지, 윗부분이 장애물 폭만큼 평평한지 확인합니다.', 'Lay it on the floor: all four bends in one plane, and the top flat for the width of the obstruction.'),
                ])}
                <div className={s.btn_row}>
                  <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => copy(
                    `[${L('4점 새들', '4-point saddle')}] ${fmt(readLen(s4h, units))} @ ${s4a}°\n${sd4.marks.map((m, i) => `${CIRCLED[i]} ${fmtLong(m.at)}`).join('\n')}`,
                  )}><Copy size={16} />{copied || L('표시 위치 복사', 'Copy marks')}</button>
                </div>
                <p className={ui.hint}>{basisNote(sd4.basis, s4a)}</p>
              </>
            )}
          </section>
        </>
      )}

      {/* ── 90° 세우기 ── */}
      {tab === 'stub' && (
        <>
          <section className={`${ui.card} ${s.card}`}>
            <h2 className={ui.cardTitle}>{L('90° 세우기 (스텁업)과 백투백', '90° stub-up and back-to-back')}</h2>
            <div className={ui.field}>
              <span className={ui.label}>{L('벤더 (공제값)', 'Bender (take-up)')}</span>
              <div className={ui.chips}>
                {TAKE_UP_IN.map(t => chip(size, t.id, (id: string) => {
                  setSize(id);
                  const row = TAKE_UP_IN.find(r => r.id === id)!;
                  setTakeUp(writeLen(isIn ? row.in : row.in * MM, units));
                }, `EMT ${t.emt}″${t.rigid ? ` · ${L('후강', 'rigid')} ${t.rigid}″` : ''}`))}
              </div>
            </div>
            <div className={s.grid3}>
              {field('cb-tu', L('공제값 (벤더에 찍힌 값)', 'Take-up (stamped on the bender)'), takeUp, v => { setTakeUp(v); setSize(''); })}
              {field('cb-stub', L('세울 높이', 'Stub height'), stubH, setStubH, { hint: L('관 끝에서 꺾인 바깥면(뒤)까지', 'From the end to the back of the bend') })}
              {field('cb-b2b', L('백투백: 두 90° 바깥면 사이 (선택)', 'Back-to-back: back to back of the 90s (optional)'), b2b, setB2b, { placeholder: L('비우면 생략', 'optional') })}
            </div>
          </section>
          <section className={`${ui.card} ${s.card}`} aria-live="polite">
            {!st.ok ? <div className={`${ui.notice} ${ui.amber}`}>{failText(st, 'stub')}</div> : (
              <>
                {markCards([{ at: st.mark, deg: 90, align: 'arrow' }, ...(Number.isFinite(bbN) && bbN > 0 ? [{ at: bbN, deg: 90, align: 'star' as const, from: L('첫 90° 바깥면에서', 'from the back of the first 90°') }] : [])])}
                {Number.isFinite(bbN) && bbN > 0 && (
                  <p className={ui.hint}>{L('② 백투백 표시는 관 끝이 아니라 첫 90°의 바깥면(세운 관의 뒤)에서 잽니다.', 'Measure the back-to-back mark ② from the back of the first 90°, not from the conduit end.')}</p>
                )}
                <div className={s.stats}>
                  {stat(fmt(st.mark), L('표시 = 높이 − 공제값', 'Mark = stub − take-up'))}
                  {stat(fmt(tuN), L('공제값', 'Take-up'))}
                </div>
                <MarkLayout marks={[{ at: st.mark, deg: 90, align: 'arrow' }]} fmt={fmt} ko={ko} title={L('① 꺾기 전 — 관에 표시할 곳', '① Before bending — where to mark')} />
                <BentShape kind="stub" marks={[]} height={stN} fmt={fmt} ko={ko} title={L('② 꺾은 뒤 모양', '② Finished shape')} />
                {steps([
                  L(`관 끝에서 ${fmtLong(st.mark)} (= ${fmt(stN)} − ${fmt(tuN)}) 에 표시합니다.`, `Mark ${fmtLong(st.mark)} from the end (${fmt(stN)} − ${fmt(tuN)}).`),
                  L('관 끝이 벤더 고리 반대쪽(바깥)으로 가게 바닥에 놓고, 표시를 화살표에 맞춥니다.', 'With the conduit end pointing away from the hook, set the mark on the arrow.'),
                  L('발판을 힘껏 밟아 관이 수직이 될 때까지 꺾고, 수평계로 90°를 확인합니다.', 'Keep heavy foot pressure on the pedal and bend until the stub is plumb; check with a level.'),
                  ...(Number.isFinite(bbN) && bbN > 0
                    ? [L(`백투백: 첫 90°의 바깥면에서 ${fmtLong(bbN)} 을 재어 표시합니다. 벤더를 반대로 놓아(고리가 첫 90° 쪽) 표시를 별표(★)에 맞추고, 두 번째 관이 첫 번째와 같은 쪽으로 서도록(U자) 90° 꺾습니다.`, `Back-to-back: measure ${fmtLong(bbN)} from the back of the first 90° and mark it. Turn the bender around (hook facing the first stub), put the mark on the star (★) and bend so the second stub points the same way as the first (a U).`)]
                    : []),
                ])}
                <div className={s.btn_row}>
                  <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => copy(
                    `[${L('90° 세우기', '90° stub')}] ${fmt(stN)} − ${fmt(tuN)} = ${fmt(st.mark)}${Number.isFinite(bbN) && bbN > 0 ? `\n${L('백투백', 'Back-to-back')} ★ ${fmtLong(bbN)}` : ''}`,
                  )}><Copy size={16} />{copied || L('표시 위치 복사', 'Copy marks')}</button>
                </div>
                <p className={ui.hint}>{L('공제값은 벤더마다 다릅니다. 기본값은 Gardner Bender 표(EMT 1/2″ 5″, 3/4″ 6″, 1″ 8″, 1-1/4″ 12″)이며, 쓰는 벤더 머리에 찍힌 값이 있으면 그 값을 넣으세요.', 'Take-up varies by bender. Defaults come from the Gardner Bender chart (EMT 1/2″ 5″, 3/4″ 6″, 1″ 8″, 1-1/4″ 12″) — use the value stamped on your bender shoe if it differs.')}</p>
              </>
            )}
          </section>
        </>
      )}

      <ShareBar title={titleStr} description={descStr} />
      <RelatedTools toolId="utilities/utility/conduit-bend-calc" />
      {seo}
    </div>
  );
}
