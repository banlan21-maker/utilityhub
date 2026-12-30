// 코디 색상 추천 본문 — 색별 기준표 (서버에서 그려 raw HTML 에 들어간다).
// 'use client' 없음. 추천 색은 화면과 같은 계산(outfitColor)으로 만든다.
import { SEASONS, SLOT_ORDER, STYLES, nearestName, recommend, type LookType, type SlotKey, type SlotsMap } from '@/lib/outfitColor';
import r from '@/app/components/ToolReference.module.css';

const TOPS = ['#FFFFFF', '#1E1F23', '#8A8F98', '#1F3354', '#D9C4A3', '#6A4630', '#6B7346', '#6E2734', '#CF9F2A', '#F2B8C6'];
const BOTTOMS = ['#4A6A94', '#8FA9C8', '#1E1F23', '#4A4E55', '#D9C4A3', '#F3EEDF', '#6B7346', '#6A4630'];

function plain(base: SlotKey, color: string): SlotsMap {
  const out = {} as SlotsMap;
  for (const k of SLOT_ORDER) out[k] = { color: k === base ? color : '#8A8F98', active: k !== 'hat' && k !== 'outer', optional: k === 'hat' || k === 'outer', style: STYLES[k][0].key };
  return out;
}
function picks(base: SlotKey, color: string, look: LookType, slot: SlotKey): string[] {
  const list = recommend(base, plain(base, color)).filter((x) => x.look === look).map((x) => x.slots[slot].color);
  // 화면에 같은 이름으로 보이는 색은 하나만
  return list.filter((hex, i) => list.findIndex((o) => nearestName(o).ko === nearestName(hex).ko) === i);
}

export default function OutfitReference({ locale }: { locale: string }) {
  const isKo = locale === 'ko';
  const L = (ko: string, en: string) => (isKo ? ko : en);
  const name = (hex: string) => { const n = nearestName(hex); return isKo ? n.ko : n.en; };
  const dot = (hex: string) => (
    <span aria-hidden="true" style={{ display: 'inline-block', width: 13, height: 13, borderRadius: '50%', background: hex, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.18)', marginRight: 5, verticalAlign: '-2px' }} />
  );
  const cell = (list: string[]) => list.map((hex, i) => <span key={hex} style={{ marginRight: 10 }}>{dot(hex)}{name(hex)}{i < list.length - 1 ? ', ' : ''}</span>);
  const row = (base: SlotKey, other: SlotKey, hex: string) => (
    <tr key={hex}>
      <td>{dot(hex)}{name(hex)}</td>
      <td style={{ textAlign: 'left' }}>{cell(picks(base, hex, 'daily', other))}</td>
      <td style={{ textAlign: 'left' }}>{cell(picks(base, hex, 'point', 'shoes'))}</td>
    </tr>
  );

  return (
    <section className={r.ref}>
      <h2>{L('상의 색별로 어울리는 하의 색', 'What color bottoms go with each top')}</h2>
      <p>{L(
        '위 도구가 추천하는 색을 표로 정리했습니다. 무난한 하의는 상의와 밝기 차이가 나는 기본색이고, 포인트 신발은 나머지를 기본색으로 두고 신발에만 색을 줄 때 고르는 색입니다.',
        'The same picks the tool makes, as a chart. Easy bottoms are basics that contrast with the top in lightness. Accent shoes are for when everything else stays neutral.')}</p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <thead><tr><th>{L('상의', 'Top')}</th><th>{L('무난한 하의', 'Easy bottoms')}</th><th>{L('포인트 신발', 'Accent shoes')}</th></tr></thead>
          <tbody>{TOPS.map((c) => row('top', 'bottom', c))}</tbody>
        </table>
      </div>
      <h2>{L('하의 색별로 어울리는 상의 색', 'What color tops go with each pair of pants')}</h2>
      <p>{L(
        '청바지, 검정 바지, 베이지 면바지처럼 자주 입는 하의를 기준으로 했습니다.',
        'Starting from bottoms people wear most, such as jeans, black trousers and beige chinos.')}</p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <thead><tr><th>{L('하의', 'Bottom')}</th><th>{L('무난한 상의', 'Easy tops')}</th><th>{L('포인트 신발', 'Accent shoes')}</th></tr></thead>
          <tbody>{BOTTOMS.map((c) => row('bottom', 'top', c))}</tbody>
        </table>
      </div>

      <h2>{L('퍼스널 컬러 계절별 색', 'Colors for each personal color season')}</h2>
      <p>{L(
        '얼굴에 가까운 상의·아우터·모자에 쓰면 좋은 색입니다. 업체마다 진단 기준과 색 목록이 조금씩 다르므로 참고용으로 보세요.',
        'Use these near your face: tops, outer layers and hats. Analysts differ on the exact lists, so treat them as a guide.')}</p>
      <div className={r.table_wrap}>
        <table className={r.table}>
          <thead><tr><th>{L('계절', 'Season')}</th><th>{L('어울리는 색 12가지', 'Twelve colors')}</th></tr></thead>
          <tbody>{(['spring', 'summer', 'autumn', 'winter'] as const).map((k) => (
            <tr key={k}>
              <td>{isKo ? SEASONS[k].ko : SEASONS[k].en}</td>
              <td style={{ textAlign: 'left', whiteSpace: 'normal', lineHeight: 1.9 }}>{SEASONS[k].colors.map((c) => <span key={c.hex} style={{ marginRight: 10, whiteSpace: 'nowrap' }}>{dot(c.hex)}{isKo ? c.ko : c.en}</span>)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>

      <h2>{L('색을 얼마나 맞춰야 할까요?', 'How much should outfit colors match?')}</h2>
      <p>{L(
        '2014년 학술지 PLOS ONE에 실린 연구(Gray 외)에서 239명에게 남녀 옷 색 조합을 평가하게 했더니, 색이 모두 똑같은 조합이나 전혀 안 맞는 조합보다 적당히 맞춘 조합이 가장 멋지다는 평가를 받았습니다. 다만 연구진도 재단, 디자인, 유행 같은 다른 요인이 많다고 밝혔습니다.',
        'In a 2014 PLOS ONE study (Gray et al.), 239 people rated color combinations for women’s and men’s outfits. Moderately matched combinations were rated most fashionable, ahead of fully matched or clashing ones. The authors also note that cut, design and trends matter.')}</p>
      <ul>
        <li>{L('3색 원칙: 널리 쓰이는 관습이지 연구로 정해진 규칙은 아닙니다. 흰색·회색·검정을 세는지도 사람마다 다릅니다. 이 도구는 흰색·회색·검정·아이보리를 바탕색으로 보고 세지 않습니다.', 'The three-color rule is a common habit, not a proven law, and people disagree on whether to count neutrals. This tool leaves out white, gray, black and ivory.')}</li>
        <li>{L('와인·버건디: 푸른 기가 돌면 쿨, 갈색 기가 돌면 웜으로 봅니다. 상품 이름보다 실제 색을 보고 판단하세요.', 'Burgundy can be cool (bluish) or warm (brownish). Judge the actual color, not the product name.')}</li>
      </ul>
    </section>
  );
}
