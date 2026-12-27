import { ui } from '@/app/components/ui';
import type { JoinMethod } from '@/lib/cableTray';
import { defaultHoleDia, defaultHoleHeight } from './lapText';
import { cutText, inchFrac, MM_PER_IN, type TrayUnits } from './trayUnits';
import s from './cable-tray-calc.module.css';

export type JoinState = { method: JoinMethod; holeText: string; diaText: string };

/** 상하 꺾임 고정 방식 선택 + 겹쳐서 볼팅일 때 구멍 입력. idBase 로 입력칸 id 를 나눈다 */
export default function JoinFields({ value, onChange, isKo, units, railMm, idBase }: {
  value: JoinState; onChange: (v: JoinState) => void; isKo: boolean; units: TrayUnits; railMm: number; idBase: string;
}) {
  const imp = units === 'imperial';
  const u = imp ? 'in' : 'mm';
  const ph = (mm: number) => (imp ? String(Math.round((mm / MM_PER_IN) * 10000) / 10000) : String(mm));
  const dh = defaultHoleHeight(railMm, units), dd = defaultHoleDia(units);
  const show = (mm: number) => (imp ? inchFrac(mm / MM_PER_IN) : cutText(mm, units));
  return (
    <>
      <div className={ui.field}>
        <span className={ui.label} id={`${idBase}-join`}>{isKo ? '꺾은 자리 고정 방식' : 'How the bend is joined'}</span>
        <div className={ui.segmented} role="group" aria-labelledby={`${idBase}-join`}>
          {(['plate', 'lap'] as const).map(m => (
            <button key={m} type="button" aria-pressed={value.method === m}
              className={`${ui.segment} ${value.method === m ? ui.segmentActive : ''}`} onClick={() => onChange({ ...value, method: m })}>
              {m === 'plate' ? (isKo ? '연결판으로 고정' : 'Splice plates') : (isKo ? '겹쳐서 볼팅' : 'Overlap & bolt')}
            </button>
          ))}
        </div>
        <p className={ui.hint}>
          {value.method === 'plate'
            ? (isKo ? '꺾은 뒤 각도 조절형 연결판을 대고 볼트로 조입니다.' : 'Fit adjustable splice plates after bending.')
            : (isKo ? '사다리형 전용. 구멍을 먼저 뚫고 가운데만 자른 뒤 접어, 겹친 구멍에 볼트를 조입니다. 연결판이 필요 없습니다.'
              : 'Ladder tray only. Drill first, cut the center, fold until the holes line up, then bolt. No splice plate needed.')}
        </p>
      </div>
      {value.method === 'lap' && (
        <div className={s.spec_grid}>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={`${idBase}-hole`}>{isKo ? `구멍 높이 (${u})` : `Hole height (${u})`}</label>
            <input id={`${idBase}-hole`} className={ui.input} type="number" inputMode="decimal" step="any" min="0"
              value={value.holeText} placeholder={ph(dh)} onChange={e => onChange({ ...value, holeText: e.target.value })} />
            <p className={ui.hint}>{isKo ? `접는 쪽 테두리에서 구멍 중심까지. 비우면 ${show(dh)}` : `From the fold flange to the hole center. Blank = ${show(dh)}`}</p>
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={`${idBase}-dia`}>{isKo ? `구멍 지름 (${u})` : `Hole diameter (${u})`}</label>
            <input id={`${idBase}-dia`} className={ui.input} type="number" inputMode="decimal" step="any" min="0"
              value={value.diaText} placeholder={ph(dd)} onChange={e => onChange({ ...value, diaText: e.target.value })} />
            <p className={ui.hint}>{isKo ? `쓸 볼트에 맞추세요. 비우면 ${show(dd)}` : `Match your bolt. Blank = ${show(dd)}`}</p>
          </div>
        </div>
      )}
    </>
  );
}
