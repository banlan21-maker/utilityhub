import type { ReactNode } from 'react';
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

export default function PrintSheet({ data, isKo, diagram }: PrintSheetProps) {
  const size = (mm: number) => shortDimension(mm, data.units);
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
      {diagram && <div className={s.diagram}>{diagram}</div>}
      <Fields fields={data.markings} className={s.markings} />
      <table>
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
                {cut.removalWidthMm != null && <div>{isKo ? '전체 제거 폭' : 'Total removal'} <b>{cutSize(cut.removalWidthMm)}</b></div>}
                {cut.openingGapMm != null && <div>{isKo ? '접은 뒤 벌어짐' : 'Gap after bending'} <b>{cutSize(cut.openingGapMm)}</b></div>}
              </td>
              <td>{cut.depthMm != null && <b>{size(cut.depthMm)}</b>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {data.supports.length > 0 && (
        <section>
          <h3>{isKo ? '사선 지지점 · 시작 꺾임 ①에서 잰 거리' : 'Slope supports measured from bend ①'}</h3>
          <Fields fields={data.supports} className={s.supports} />
        </section>
      )}
      <p className={s.note}>{isKo
        ? '그림은 축척이 없는 개략도입니다. 절단 전 현장 실측값과 설계도서, 제조사 기준을 확인하세요.'
        : 'Diagram not to scale. Verify site measurements, project drawings and manufacturer instructions before cutting.'}</p>
    </article>
  );
}
