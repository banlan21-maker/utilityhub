import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Printer } from 'lucide-react';
import { ui } from '@/app/components/ui';
import styles from './cable-tray-calc.module.css';
import { cutDimension, shortDimension, type PrintField, type TrayPrintData } from './trayPrint';
import s from './print-sheet.module.css';

function Fields({ fields, className }: { fields: PrintField[]; className: string }) {
  return (
    <dl className={className}>
      {fields.map(({ label, value }) => (
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

type PrintSheetProps = { data: TrayPrintData; isKo: boolean; diagram?: ReactNode };

/** 안내만 있는 경우에는 인쇄용 Portal과 body 속성을 만들지 않는다. */
export function TrayActions({ isKo, copyText, sheet }: {
  isKo: boolean;
  copyText: () => string;
  sheet?: Pick<PrintSheetProps, 'data' | 'diagram'>;
}) {
  const [copyMsg, setCopyMsg] = useState('');
  // 복사한 뒤 결과가 바뀌면 '복사됨' 을 숨긴다 (클립보드에는 이전 결과가 있으므로)
  const [copiedText, setCopiedText] = useState('');
  const currentText = copyText();
  const [printTarget, setPrintTarget] = useState<HTMLElement | null>(null);
  const printable = !!sheet;
  useEffect(() => {
    if (!printable) return;
    const frame = requestAnimationFrame(() => setPrintTarget(document.body));
    return () => cancelAnimationFrame(frame);
  }, [printable]);

  useEffect(() => {
    if (!printable || !printTarget) return;
    printTarget.setAttribute('data-ct-print', '');
    return () => printTarget.removeAttribute('data-ct-print');
  }, [printable, printTarget]);

  const handleCopy = async () => {
    try {
      const url = `theutilhub.com/${isKo ? 'ko' : 'en'}/utilities/utility/cable-tray-calc`;
      await navigator.clipboard.writeText(`${currentText}\n${url}`);
      setCopiedText(currentText);
      setCopyMsg(isKo ? '✓ 복사됨' : '✓ Copied');
    } catch {
      setCopyMsg(isKo ? '복사 실패 — 직접 선택해 복사하세요' : 'Copy failed — select and copy manually');
    }
    setTimeout(() => setCopyMsg(''), 2500);
  };

  return (
    <>
      <div className={styles.result_actions}>
        <button type="button" className={`${ui.button} ${ui.primary}`} onClick={handleCopy}>
          <Copy size={16} aria-hidden /> {sheet ? (isKo ? '전체 결과 복사' : 'Copy all results') : (isKo ? '안내 복사' : 'Copy guide')}
        </button>
        {sheet && (
          <button type="button" className={`${ui.button} ${ui.secondary}`}
            disabled={!printTarget} onClick={() => window.print()}>
            <Printer size={16} aria-hidden /> {isKo ? '치수표 인쇄' : 'Print cut sheet'}
          </button>
        )}
      </div>
      {copyMsg && (copiedText === currentText || !copyMsg.startsWith('✓')) && <p className={`${styles.copy_msg} ${copyMsg.startsWith('✓') ? '' : styles.copy_msg_fail}`} role="status">{copyMsg}</p>}
      {sheet && printTarget && createPortal(<PrintSheet isKo={isKo} {...sheet} />, printTarget)}
    </>
  );
}

export default function PrintSheet({ data, isKo, diagram }: PrintSheetProps) {
  const single = data.kind === 'single-bend';
  const size = (mm: number) => single ? cutDimension(mm, data.units) : shortDimension(mm, data.units);
  const lap = data.cuts.some(c => c.hole);
  const cutSize = (mm: number) => cutDimension(mm, data.units);
  return (
    <article className={`light-island ${s.sheet}`}>
      <header>
        <h2>{data.title}</h2>
        <strong>{data.units === 'metric' ? 'mm' : 'ft / in · 1/16″'}</strong>
      </header>
      <Fields fields={data.inputs} className={s.inputs} />
      {data.warnings.length > 0 && (
        <div className={s.warning}>{data.warnings.map(text => <p key={text}>{text}</p>)}</div>
      )}
      {diagram && <div className={`${s.diagram} ${lap && !single ? s.diagram_pair : ''}`}>{diagram}</div>}
      {data.markings.length > 0 && <Fields fields={data.markings} className={s.markings} />}
      <table className={lap ? s.lap_table : undefined}>
        <thead>
          <tr>
            <th scope="col">{isKo ? '가공 위치' : 'Location'}</th>
            <th scope="col">{isKo ? '가공 방법' : 'Method'}</th>
            <th scope="col">{isKo ? '폭 또는 벌어짐' : 'Width or gap'}</th>
            <th scope="col">{isKo ? '깊이' : 'Depth'}</th>
          </tr>
        </thead>
        <tbody>
          {data.cuts.map(cut => (
            <tr key={cut.id}>
              <th scope="row">{cut.label}</th>
              <td>{cut.method}{cut.note && <div>{cut.note}</div>}</td>
              <td>
                {cut.halfWidthMm != null && <div>{isKo ? '한쪽 폭' : 'Each side'} <b>{cutSize(cut.halfWidthMm)}</b></div>}
                {cut.removalWidthMm != null && <div>{lap ? (isKo ? '테두리 제거 폭' : 'Flange removal') : (isKo ? '전체 제거 폭' : 'Total removal')} <b>{cutSize(cut.removalWidthMm)}</b></div>}
                {cut.hole && cut.hole.status !== 'invalid' && cut.hole.status !== 'cuts-slit' && (
                  <>
                    <div>{isKo ? '구멍: 중심선에서 한쪽' : 'Hole: each side of center'} <b>{cutSize(cut.hole.offsetMm)}</b></div>
                    <div>{isKo ? '구멍: 접는 테두리에서' : 'Hole: from fold flange'} <b>{cutSize(cut.hole.heightMm)}</b></div>
                    <div>{isKo ? '구멍 지름' : 'Hole diameter'} <b>{cutSize(cut.hole.diaMm)}</b></div>
                  </>
                )}
                {cut.openingGapMm != null && <div>{isKo ? '접은 뒤 벌어짐' : 'Gap after bending'} <b>{cutSize(cut.openingGapMm)}</b></div>}
              </td>
              <td>{cut.depthMm != null && <b>{size(cut.depthMm)}</b>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {data.supports.length > 0 && (
        <section>
          <h3>{single ? (lap ? (isKo ? '지지 위치' : 'Supports') : (isKo ? '연결판과 지지 위치' : 'Splice and supports'))
            : (isKo ? '사선 지지점 · 시작 꺾임 ①에서 잰 거리' : 'Slope supports measured from bend ①')}</h3>
          <Fields fields={data.supports} className={s.supports} />
        </section>
      )}
      {data.basis?.map(line => <p key={line} className={lap ? s.basis : undefined}>{line}</p>)}
      <p className={s.note}>{single
        ? (isKo ? '상세도는 실제 비율입니다. 인쇄물에서 직접 재지 말고 표의 치수와 현장 실측값, 설계도서, 제조사 기준을 대조하세요.'
          : 'Detail drawn in proportion. Do not measure the printout. Check listed dimensions against site measurements, drawings and manufacturer instructions.')
        : isKo
        ? '그림은 축척이 없는 개략도입니다. 절단 전 현장 실측값과 설계도서, 제조사 기준을 확인하세요.'
        : 'Diagram not to scale. Verify site measurements, project drawings and manufacturer instructions before cutting.'}</p>
    </article>
  );
}
