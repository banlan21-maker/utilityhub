import { ui } from '@/app/components/ui';
import { TrayActions } from './PrintSheet';
import s from './cable-tray-calc.module.css';

export default function TrayFittingGuide({ kind, isKo, step = 2, summary }: {
  kind: 'riser' | 'branch';
  isKo: boolean;
  step?: number;
  summary?: string;
}) {
  const branch = kind === 'branch';
  const title = branch
    ? (isKo ? '기성 T·십자 분기 피팅을 사용하세요' : 'Use a factory-made tee or cross fitting')
    : (isKo ? '기성 90° 수직 엘보를 사용하세요' : 'Use a factory-made 90° vertical elbow');
  const intro = branch
    ? (isKo ? '직선 트레이의 측면 레일을 잘라 T·십자 분기를 제작하는 치수는 확인된 근거가 없어 제공하지 않습니다.'
      : 'This calculator does not provide dimensions for cutting straight tray side rails to form a tee or cross because a verified fabrication method is unavailable.')
    : (isKo ? '직선 트레이를 절단해 90° 수직 전환을 만드는 현장 가공 치수는 확인된 근거가 없어 제공하지 않습니다.'
      : 'This calculator does not provide field-cut dimensions for forming a 90° vertical transition from straight tray because a verified fabrication method is unavailable.');
  const instructions = branch ? [
    isKo ? '분기 형태와 트레이 규격에 맞는 기성 피팅을 선택하세요. 지지대 위치와 개수는 해당 피팅의 제조사 설치도와 설계도서를 확인하세요.'
      : "Select a fitting that matches the branch layout and tray size. Check the manufacturer's installation drawings and project specifications for support locations and quantities.",
  ] : isKo ? [
    '수직 구간 상단의 엘보는 양 끝을 지지합니다.',
    '하단의 엘보는 위쪽 끝에 지지대를 두고, 아래쪽 끝에서 600mm(2ft) 이내에도 지지대를 둡니다.',
    '수직 트레이는 양쪽 레일을 고정합니다. 길이가 12ft 미만이면 최소 1곳, 12ft 초과이면 최소 2곳을 지지합니다.',
    '수직 구간 케이블은 보통 450mm(18in) 간격으로 고정합니다.',
  ] : [
    'Support an elbow at the top of a vertical run at both ends.',
    'For a bottom elbow, provide support at its upper end and within 600 mm (2 ft) of its lower end.',
    'Secure both side rails of vertical trays. Provide at least one support location for lengths under 12 ft and at least two for lengths over 12 ft.',
    'Cables on vertical runs are generally fastened every 450 mm (18 in).',
  ];
  const basis = branch ? '' : 'NEMA VE 2-2018 3.5.1.6 · 3.3.10 · 4.5';
  return (
    <section className={`${ui.card} ${s.step_card}`}>
      <div className={`${ui.badge} ${s.step_label}`}>STEP {step}</div>
      <h2 className={`${ui.cardTitle} ${s.step_title}`}>{title}</h2>
      {summary && <strong>{summary}</strong>}
      <p className={s.step_hint}>{intro}</p>
      <ul className={s.fitting_list}>{instructions.map(line => <li key={line}>{line}</li>)}</ul>
      {basis && <p className={s.source_note}>{basis}</p>}
      <TrayActions isKo={isKo} copyText={() => [title, summary, intro, ...instructions, basis].filter(Boolean).join('\n')} />
    </section>
  );
}
