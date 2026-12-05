// PDF 검색 변환 — 품질(렌더 배율)별 해상도·글자 크기 기준표 (서버에서 그림).
// 화면의 품질 선택(1.5×·2.0×·3.0×)과 같다. PDF 1pt = 1/72인치이므로 배율 s 는 72·s DPI 로 그린 것과 같다.
// 글자 픽셀 기준은 Tesseract 문서: "10pt × 300dpi 에서 x높이 약 20px, 10px 아래면 정확도가 크게 떨어진다".
import s from '@/app/components/ToolReference.module.css';

const SCALES = [1.5, 2, 3];
const POINTS = [8, 9, 10, 11, 12, 14];
/** 소문자 x 높이 ≈ 글자 크기의 0.48배 (10pt·300dpi = 41.7px 글자에서 x높이 약 20px) */
const X_RATIO = 0.48;
const A4 = { w: 595, h: 842 };

export default function OcrReference({ locale }: { locale: string }) {
  const ko = locale === 'ko';
  const xh = (pt: number, sc: number) => pt * sc * X_RATIO;
  const cls = (px: number) => (px >= 20 ? s.good : px < 10 ? s.weak : undefined);
  return (
    <section className={s.ref} aria-labelledby="ocr-ref">
      <h2 id="ocr-ref">{ko ? '품질 설정과 글자 크기 기준표' : 'Quality setting and text size chart'}</h2>
      <p>
        {ko
          ? <>이 도구는 PDF 페이지를 이미지로 그린 뒤 OCR 엔진(Tesseract)으로 글자를 읽고, 그 글자를 보이지 않는 텍스트 층으로 원래 페이지 위에 겹쳐 검색할 수 있는 PDF를 만듭니다. PDF의 1pt는 1/72인치라서 품질 2.0×는 <code>72 × 2 = 144 DPI</code>로 그린 것과 같습니다. Tesseract 문서는 10pt 글자를 300 DPI로 읽을 때 소문자 x의 높이가 약 20픽셀이고, 10픽셀 아래로 내려가면 정확도가 크게 떨어진다고 안내합니다. 그래서 글자가 작은 문서일수록 품질을 올려야 합니다.</>
          : <>This tool draws each PDF page as an image, reads the text with the Tesseract OCR engine and lays it back over the page as an invisible text layer, so the PDF becomes searchable. One PDF point is 1/72 inch, so the 2.0× setting is the same as rendering at <code>72 × 2 = 144 DPI</code>. The Tesseract documentation notes that 10 pt text at 300 DPI has a lowercase x about 20 pixels high, and that accuracy drops sharply below about 10 pixels — so small print needs a higher setting.</>}
      </p>

      <h3>{ko ? '품질 설정별 해상도' : 'Resolution for each setting'}</h3>
      <div className={s.table_wrap}>
        <table className={s.table}>
          <caption>{ko ? 'A4 한 페이지(595 × 842pt) 기준. 결과 PDF 크기는 이미지가 들어가므로 원본보다 커지고, 배율이 높을수록 처리 시간도 길어집니다.' : 'For one A4 page (595 × 842 pt). The output PDF holds page images, so it is larger than the original, and higher settings take longer.'}</caption>
          <thead><tr><th>{ko ? '설정' : 'Setting'}</th><th>DPI</th><th>{ko ? 'A4 이미지 크기 (px)' : 'A4 image (px)'}</th><th>{ko ? '언제 쓰나' : 'When to use'}</th></tr></thead>
          <tbody>
            {SCALES.map(sc => (
              <tr key={sc}>
                <td>{sc.toFixed(1)}×</td>
                <td>{Math.round(72 * sc)}</td>
                <td>{Math.round(A4.w * sc)} × {Math.round(A4.h * sc)}</td>
                <td>{sc === 1.5 ? (ko ? '14pt 이상 큰 글씨, 빠르게' : 'Large text (14 pt and up), quick jobs') : sc === 2 ? (ko ? '본문 11pt 이상 보통 문서 (기본 권장)' : 'Most documents with 11 pt+ body text (default)') : (ko ? '10pt 이하 본문·각주·표' : 'Body text 10 pt or smaller, footnotes, tables')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>{ko ? '글자 크기별 x 높이 (픽셀, 대략)' : 'Lowercase x height by text size (pixels, approx.)'}</h3>
      <div className={s.table_wrap}>
        <table className={s.table}>
          <caption>{ko ? `x 높이 ≈ 글자 크기(pt) × 배율 × ${X_RATIO}. 초록은 20px 이상(정확도 좋음), 흐린 숫자는 10px 미만(인식 어려움). 글꼴에 따라 달라지며, 한글은 획이 많아 같은 크기라도 한 단계 높은 설정이 안전합니다. 처음부터 컴퓨터로 만든 깨끗한 PDF는 잡티가 없어 이 기준보다 조금 작아도 잘 읽히는 편입니다.` : `x height ≈ text size (pt) × setting × ${X_RATIO}. Green is 20 px or more (good accuracy); faded is under 10 px (hard to read). Fonts vary; dense scripts such as Korean or Chinese benefit from one step higher. Clean, computer-made PDFs have no noise and often read well slightly below these thresholds.`}</caption>
          <thead><tr><th>{ko ? '글자 크기' : 'Text size'}</th>{SCALES.map(sc => <th key={sc}>{sc.toFixed(1)}×</th>)}</tr></thead>
          <tbody>{POINTS.map(pt => <tr key={pt}><td>{pt}pt</td>{SCALES.map(sc => { const v = xh(pt, sc); return <td key={sc} className={cls(v)}>{v.toFixed(1)}</td>; })}</tr>)}</tbody>
        </table>
      </div>

      <h3>{ko ? '스캔 문서는 원본 해상도가 먼저입니다' : 'For scans, the original resolution comes first'}</h3>
      <ul>
        {(ko ? [
          '스캔한 PDF는 이미 이미지라서 설정을 올려도 원래 스캔에 없던 선명함은 생기지 않습니다. 새로 스캔할 수 있다면 300 DPI, 흑백(회색조)으로 스캔하는 것이 가장 효과가 큽니다.',
          '기울어진 페이지, 그림자, 얼룩, 낮은 대비가 인식률을 떨어뜨립니다. 스캔할 때 문서를 평평하게 펴고 스캐너 앱의 자동 보정을 켜세요.',
          '손글씨, 도장, 복잡한 표 안의 작은 글자는 OCR이 잘 읽지 못합니다. 결과 PDF에서 Ctrl+F로 핵심 단어를 몇 개 검색해 제대로 잡히는지 확인하세요.',
          '문서 언어를 정확히 고르면 정확도가 올라갑니다. 한국어와 영어가 섞인 문서는 기본값 "한국어 + 영어"를 쓰세요.',
        ] : [
          'A scanned PDF is already an image, so a higher setting cannot add detail the scan never had. If you can rescan, 300 DPI in greyscale makes the biggest difference.',
          'Skewed pages, shadows, stains and low contrast all lower accuracy. Flatten the document and turn on your scanner app’s auto-correction.',
          'Handwriting, stamps and tiny text inside complex tables are hard for OCR. Search a few key words with Ctrl+F in the result to check they were picked up.',
          'Choosing the right language improves accuracy. For documents that mix Korean and English, keep the default “Korean + English”.',
        ]).map(t => <li key={t}>{t}</li>)}
      </ul>
    </section>
  );
}
