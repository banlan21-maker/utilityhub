import type { ReactNode } from 'react';
import { ui } from '@/app/components/ui';
import { calcSingleBend, FIELD_BEND_MAX_DEG, lapHole, type CutKind } from '@/lib/cableTray';
import { BendDetail } from './FlatPattern';
import JoinFields, { type JoinState } from './JoinFields';
import { LapDetail } from './LapPattern';
import { TrayActions } from './PrintSheet';
import TrayFittingGuide from './TrayFittingGuide';
import { cutDimension, singleBendPrintData } from './trayPrint';
import type { TrayUnits } from './trayUnits';
import s from './cable-tray-calc.module.css';

export type SingleBendFields = { turn: 'horizontal' | 'up' | 'down'; angleText: string };

type Props = {
  fields: SingleBendFields;
  onChange: (fields: SingleBendFields) => void;
  isKo: boolean;
  units: TrayUnits;
  widthMm: number;
  heightMm: number;
  widthField: ReactNode;
  heightField: ReactNode;
  cutName: (kind: CutKind) => string;
  join: JoinState;
  onJoinChange: (v: JoinState) => void;
  /** 구멍 높이·지름 (mm) */
  holeMm: number;
  diaMm: number;
};

export default function SingleBendPanel({ fields, onChange, isKo, units, widthMm, heightMm, widthField, heightField, cutName, join, onJoinChange, holeMm, diaMm }: Props) {
  const { turn, angleText } = fields;
  const horizontal = turn === 'horizontal';
  const labels = isKo
    ? { horizontal: '수평', up: '수직 위로', down: '수직 아래로' }
    : { horizontal: 'Horizontal', up: 'Vertical up', down: 'Vertical down' };
  const angleDeg = Number(angleText);
  const result = !angleText.trim() ? null : calcSingleBend(horizontal
    ? { direction: 'horizontal', widthMm, angleDeg }
    : { direction: 'vertical', turn, heightMm, angleDeg, join: join.method });

  const renderResult = () => {
    if (!result) return null;
    if (result.status === 'invalid') {
      return (
        <p role="alert" className={`${ui.notice} ${ui.red}`}>
          {result.reason === 'angle'
            ? (isKo ? '0°보다 큰 각도를 입력하세요.' : 'Enter an angle greater than 0°.')
            : (isKo ? '0보다 큰 규격을 선택하세요.' : 'Choose a positive tray size.')}
        </p>
      );
    }
    if (result.status === 'factory-elbow') {
      if (!horizontal && angleDeg === 90) return <TrayFittingGuide kind="riser" isKo={isKo} step={3} />;
      return (
        <section className={`${ui.card} ${s.step_card}`} role="status">
          <div className={`${ui.notice} ${ui.amber}`}>
            {isKo
              ? `${angleDeg}°는 한 번 꺾기 계산 상한(${FIELD_BEND_MAX_DEG}°)을 넘습니다. 기성 ${horizontal ? '수평' : '수직'} 엘보를 검토하세요.`
              : `${angleDeg}° exceeds the ${FIELD_BEND_MAX_DEG}° limit for a single bend. Consider a factory-made ${horizontal ? 'horizontal' : 'vertical'} elbow.`}
          </div>
          {horizontal && (angleDeg === 60 || angleDeg === 90) && (
            <p className={s.step_hint}>{isKo
              ? `기성 수평 엘보는 양 끝에서 각각 600mm(2ft) 이내와 호의 ${angleDeg / 2}° 지점을 지지합니다(NEMA VE 2-2018 3.5.1.1).`
              : `Support the factory elbow within 600 mm (2 ft) of each end and at the ${angleDeg / 2}° point of the arc (NEMA VE 2-2018 3.5.1.1).`}</p>
          )}
        </section>
      );
    }

    const { bend } = result;
    const routeLabel = labels[turn];
    const hole = bend.kind === 'lap' ? lapHole(heightMm, angleDeg, holeMm, diaMm) : undefined;
    const holeOk = !!hole && (hole.status === 'ok' || hole.status === 'thin');
    const data = singleBendPrintData({ result, routeLabel, cutName, units, isKo, hole });
    const diagram = hole ? <LapDetail bend={bend} hole={hole} name={routeLabel} isKo={isKo} units={units} /> : <BendDetail bend={bend} name={routeLabel} direction={horizontal ? 'horizontal' : 'vertical'} isKo={isKo} units={units} />;
    const dimensions = [
      ...(bend.kind === 'slit' ? [
        { label: isKo ? '접은 뒤 윗면 틈' : 'Top gap after bending', mm: bend.fullMm },
      ] : [
        { label: isKo ? '중심선에서 한쪽' : 'Each side of center', mm: bend.halfMm },
        { label: hole ? (isKo ? '테두리 제거 폭' : 'Flange removal width') : (isKo ? 'V-컷 전체 폭' : 'Full V-cut width'), mm: bend.fullMm },
      ]),
      ...(hole && holeOk ? [
        { label: isKo ? '구멍: 중심선에서 한쪽' : 'Hole: each side of center', mm: hole.offsetMm },
        { label: isKo ? '구멍: 접는 테두리에서' : 'Hole: from fold flange', mm: hole.heightMm },
      ] : []),
      { label: isKo ? '절단 깊이' : 'Cut depth', mm: bend.depthMm },
      ...(hole && holeOk ? [{ label: isKo ? '구멍 지름' : 'Hole diameter', mm: hole.diaMm }] : []),
    ];
    const summary = `${routeLabel} · ${angleDeg}° · ${cutName(bend.kind)}`;
    const basis = data.basis ?? [];
    const copyText = () => [
      `[${data.title}] ${cutName(bend.kind)}`,
      data.inputs.map(({ label, value }) => `${label} ${value}`).join(' · '),
      ...dimensions.map(({ label, mm }) => `${label} ${cutDimension(mm, units)}`),
      data.cuts[0].note, `${data.supports[0].label}: ${data.supports[0].value}`, ...data.warnings, ...basis,
    ].join('\n');

    return (
      <section className={`${ui.card} ${s.step_card}`}>
        <div className={`${ui.badge} ${s.step_label}`}>STEP 3</div>
        <h2 className={`${ui.cardTitle} ${s.step_title}`} aria-live="polite">{summary}</h2>
        <div className={s.single_dimensions}>
          {dimensions.map(({ label, mm }) => (
            <div key={label} className={s.cut_card}>
              <div className={s.cut_label}>{label}</div>
              <strong>{cutDimension(mm, units)}</strong>
            </div>
          ))}
        </div>
        <p className={s.step_hint}>{data.cuts[0].note}</p>
        {data.warnings.slice(1).map(w => <div key={w} className={`${ui.notice} ${holeOk ? ui.amber : ui.red}`}>{w}</div>)}
        {diagram}
        <div className={`${ui.notice} ${ui.blue}`}><span><strong>{data.supports[0].label}</strong> — {data.supports[0].value}. {data.warnings[0]}</span></div>
        <div>{basis.map(line => <p className={s.source_note} key={line}>{line}</p>)}</div>
        <TrayActions isKo={isKo} copyText={copyText} sheet={{ data, diagram }} />
      </section>
    );
  };

  return (
    <>
      <section className={`${ui.card} ${s.step_card}`}>
        <div className={`${ui.badge} ${s.step_label}`}>STEP 2</div>
        <h2 className={`${ui.cardTitle} ${s.step_title}`}>{isKo ? '한 번 꺾기' : 'Single bend'}</h2>
        <div className={ui.chips} role="group" aria-label={isKo ? '방향' : 'Direction'}>
          {(['horizontal', 'up', 'down'] as const).map(key => (
            <button type="button" key={key} aria-pressed={turn === key}
              className={`${ui.chip} ${turn === key ? ui.chipActive : ''}`} onClick={() => onChange({ ...fields, turn: key })}>
              {labels[key]}
            </button>
          ))}
        </div>
        <div className={s.spec_grid}>
          {horizontal ? widthField : heightField}
          <div className={ui.field}>
            <label className={ui.label} htmlFor="ct-single-angle">{isKo ? '꺾임 각도 직접 입력 (°)' : 'Enter bend angle (°)'}</label>
            <input id="ct-single-angle" className={ui.input} type="number" inputMode="decimal" step="any" min="0"
              value={angleText} placeholder={isKo ? '예: 22.5' : 'e.g. 22.5'} onChange={e => onChange({ ...fields, angleText: e.target.value })} />
            <div className={ui.chips}>
              {[30, 45].map(a => (
                <button key={a} type="button" aria-pressed={angleDeg === a}
                  className={`${ui.chip} ${angleDeg === a ? ui.chipActive : ''}`} onClick={() => onChange({ ...fields, angleText: String(a) })}>
                  {a}°
                </button>
              ))}
            </div>
          </div>
        </div>
        {!horizontal && <JoinFields value={join} onChange={onJoinChange} isKo={isKo} units={units} railMm={heightMm} idBase="ct-single" />}
      </section>
      {renderResult()}
    </>
  );
}
