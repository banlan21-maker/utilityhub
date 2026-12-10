// 배터리 라벨 예시 그림 4종 — 실제 브랜드·로고 없는 가짜 라벨. 색은 CSS 변수(밝은·어두운 화면).
// 초록 동그라미 = 용량(물통 크기), 주황 동그라미 = 출력(수도꼭지 세기)
import s from './camping-power-calc.module.css';

export const LABEL_KINDS = ['powerbank', 'station', 'battery12v', 'ev'] as const;
export type LabelKind = (typeof LABEL_KINDS)[number];

export const labelName = (k: LabelKind, ko: boolean) => ({
  powerbank: ko ? '보조배터리 뒷면' : 'Power bank (back)',
  station: ko ? '캠핑용 파워뱅크 옆면' : 'Power station (side)',
  battery12v: ko ? '12V 캠핑 배터리 윗면' : '12 V battery (top)',
  ev: ko ? '전기차 설명서' : 'EV owner’s manual',
})[k];

type Hi = 'cap' | 'out';
interface Line { t: string; hi?: Hi; note?: string }

function Label({ title, lines, ko }: { title: string; lines: Line[]; ko: boolean }) {
  const H = 96 + lines.length * 38;
  return (
    <svg viewBox={`0 0 420 ${H}`} className={s.label_svg} role="img" aria-label={title}>
      <rect x="10" y="10" width="400" height={H - 20} rx="12" className={s.lbl_plate} />
      <text x="26" y="38" className={s.lbl_title}>{title}</text>
      {lines.map((l, i) => {
        const y = 74 + i * 38;
        const w = [...l.t].reduce((a, ch) => a + (ch.charCodeAt(0) > 0x1100 ? 18 : 9.8), 18); // 한글은 글자 폭이 넓다
        return (
          <g key={i}>
            {l.hi && <rect x="20" y={y - 23} width={w} height="32" rx="16" className={l.hi === 'cap' ? s.lbl_cap : s.lbl_out} />}
            <text x="28" y={y} className={s.lbl_text}>{l.t}</text>
            {l.note && <text x={300} y={y} className={l.hi === 'cap' ? s.lbl_note_cap : s.lbl_note_out}>{l.note}</text>}
          </g>
        );
      })}
      <text x="26" y={H - 22} className={s.lbl_small}>{ko ? '초록 = 용량(물통 크기) · 주황 = 힘(수도꼭지 세기)' : 'Green = capacity (tank size) · Orange = power (faucet)'}</text>
    </svg>
  );
}

export default function BatteryLabel({ kind, ko }: { kind: LabelKind; ko: boolean }) {
  const cap = ko ? '← 용량' : '← capacity';
  const out = ko ? '← 힘(출력)' : '← power';
  switch (kind) {
    case 'powerbank':
      return <Label ko={ko} title="POWER BANK" lines={[
        { t: 'Capacity: 20000mAh', hi: 'cap', note: cap },
        { t: '3.7V (74Wh)', hi: 'cap', note: cap },
        { t: 'Output: USB-C 65W Max', hi: 'out', note: out },
        { t: 'Input: 5V⎓3A' },
      ]} />;
    case 'station':
      return <Label ko={ko} title="PORTABLE POWER STATION" lines={[
        { t: 'Capacity: 1024Wh', hi: 'cap', note: cap },
        { t: ko ? 'AC Output: 220V~ 1800W' : 'AC Output: 120V~ 1800W', hi: 'out', note: out },
        { t: 'USB-C: 100W Max' },
      ]} />;
    case 'battery12v':
      return <Label ko={ko} title="LiFePO4 DEEP CYCLE" lines={[
        { t: '12.8V', note: ko ? '← 전압(V)' : '← volts (V)' },
        { t: '100Ah', hi: 'cap', note: cap },
        { t: 'Max discharge: 100A' },
      ]} />;
    case 'ev':
      return <Label ko={ko} title={ko ? '제원 · 배터리' : 'Specifications · Battery'} lines={[
        { t: ko ? '배터리 종류: 리튬이온' : 'Type: Lithium-ion' },
        { t: ko ? '배터리 용량: 77.4kWh' : 'Capacity: 77.4 kWh', hi: 'cap', note: cap },
        { t: ko ? 'V2L 출력: 3.6kW' : 'V2L output: 1.9 kW (120 V)', hi: 'out', note: out },
      ]} />;
  }
}
