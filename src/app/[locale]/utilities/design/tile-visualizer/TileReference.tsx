// 욕실 타일 — 크기별 장수·자르는 장수·줄눈재 기준표 (서버에서 그림).
// 장수는 시뮬레이터와 같은 countTiles 로 센다 (0.5mm 미만으로 걸치는 조각은 세지 않음).
import { countTiles } from '@/lib/tileVisualizer';
import s from '@/app/components/ToolReference.module.css';

const SIZES: [number, number][] = [[100, 100], [300, 300], [300, 600], [600, 600], [800, 800], [600, 1200]];
const WALL = { W: 2000, H: 2400 };
const FLOOR = { W: 1500, H: 2000 };
/** 줄눈재 소요량에 쓰는 보통 타일 두께 (mm) — 제품마다 다르다 */
const THICK: Record<string, number> = { '100x100': 6, '300x300': 8, '300x600': 9, '600x600': 10, '800x800': 10, '600x1200': 10 };
/** 줄눈재 제조사들이 쓰는 일반식: (A+B)/(A×B) × 줄눈 폭 × 깊이 × 1.6 = kg/㎡ */
const groutKg = (a: number, b: number, joint: number, depth: number) => ((a + b) / (a * b)) * joint * depth * 1.6;

export default function TileReference({ locale }: { locale: string }) {
  const ko = locale === 'ko';
  const name = ([w, h]: [number, number]) => `${w}×${h}`;
  const perM2 = ([w, h]: [number, number], g: number) => 1e6 / ((w + g) * (h + g));
  const face = (sz: [number, number], area: { W: number; H: number }, origin: 'corner' | 'center') =>
    countTiles(area.W, area.H, { w: sz[0], h: sz[1], grout: 2, stagger: 0, origin });
  const ex = face([300, 600], WALL, 'corner');

  return (
    <section className={s.ref} aria-labelledby="tile-ref">
      <h2 id="tile-ref">{ko ? '타일 크기별 장수·줄눈 기준표' : 'Tile count and grout charts by size'}</h2>
      <p>
        {ko
          ? <>타일 장수는 면적 ÷ 타일 한 장 넓이로 끝나지 않습니다. 벽 끝에서 잘리는 조각도 한 장을 통째로 써야 하고, 타일이 클수록 잘리는 비율이 커집니다. 아래 표는 이 시뮬레이터가 화면에서 쓰는 것과 같은 방식으로 실제 배치를 세어 만든 것입니다. 예를 들어 폭 2.0m × 높이 2.4m 욕실 벽에 300×600 타일을 세로로 붙이면(줄눈 2mm, 모서리부터) 모두 {ex.total}장이 들어가고 그중 {ex.cut}장을 잘라야 합니다.</>
          : <>Tile count is not just area divided by tile area. Every piece cut at an edge still uses a whole tile, and the bigger the tile, the bigger the share that gets cut. The tables below count real layouts the same way the visualizer does on screen. A 2.0 m × 2.4 m (6′7″ × 7′10″) bathroom wall in 300 × 600 mm (12″ × 24″) tiles set portrait with 2 mm joints from the corner takes {ex.total} tiles, {ex.cut} of them cut.</>}
      </p>

      <h3>{ko ? '1㎡에 들어가는 타일 장수 (자르는 몫 제외)' : 'Tiles per square metre (before cutting waste)'}</h3>
      <div className={s.table_wrap}>
        <table className={s.table}>
          <caption>{ko ? '장수 = 1,000,000 ÷ ((가로 + 줄눈) × (세로 + 줄눈)), 단위 mm. 실제 주문은 아래 "한 면 장수"나 시뮬레이터의 장수를 쓰세요.' : 'Tiles = 1,000,000 ÷ ((width + joint) × (height + joint)) in mm. For an order, use the per-wall counts below or the visualizer.'}</caption>
          <thead><tr><th>{ko ? '타일 (mm)' : 'Tile (mm)'}</th><th>{ko ? '줄눈 2mm' : '2 mm joint'}</th><th>{ko ? '줄눈 3mm' : '3 mm joint'}</th></tr></thead>
          <tbody>{SIZES.map(sz => <tr key={name(sz)}><td>{name(sz)}</td><td>{perM2(sz, 2).toFixed(2)}</td><td>{perM2(sz, 3).toFixed(2)}</td></tr>)}</tbody>
        </table>
      </div>

      <h3>{ko ? `한 면에 들어가는 장수와 자르는 장수 (줄눈 2mm)` : 'Tiles and cuts for one surface (2 mm joints)'}</h3>
      <div className={s.table_wrap}>
        <table className={s.table}>
          <caption>{ko ? '"전체 / 자름" 순서. 벽은 타일을 세로로(긴 변이 위아래) 붙인 경우입니다. 시작점을 모서리에서 가운데로 바꾸면 양쪽 끝 조각이 같은 크기가 되어 보기 좋아지지만, 자르는 장수가 늘 수 있습니다.' : 'Shown as "total / cut". Wall tiles are set portrait (long side vertical). Starting from the centre makes the edge pieces match on both sides, which looks better but can mean more cuts.'}</caption>
          <thead>
            <tr><th rowSpan={2}>{ko ? '타일 (mm)' : 'Tile (mm)'}</th><th colSpan={2}>{ko ? '벽 2.0 × 2.4m' : 'Wall 2.0 × 2.4 m'}</th><th colSpan={2}>{ko ? '바닥 1.5 × 2.0m' : 'Floor 1.5 × 2.0 m'}</th></tr>
            <tr><th>{ko ? '모서리부터' : 'From corner'}</th><th>{ko ? '가운데부터' : 'From centre'}</th><th>{ko ? '모서리부터' : 'From corner'}</th><th>{ko ? '가운데부터' : 'From centre'}</th></tr>
          </thead>
          <tbody>
            {SIZES.map(sz => {
              const cells = [face(sz, WALL, 'corner'), face(sz, WALL, 'center'), face(sz, FLOOR, 'corner'), face(sz, FLOOR, 'center')];
              return <tr key={name(sz)}><td>{name(sz)}</td>{cells.map((c, i) => <td key={i}>{c.total} / {c.cut}</td>)}</tr>;
            })}
          </tbody>
        </table>
      </div>

      <h3>{ko ? '줄눈재 소요량 (kg/㎡, 대략)' : 'Grout needed (kg per m², approximate)'}</h3>
      <div className={s.table_wrap}>
        <table className={s.table}>
          <caption>{ko ? '줄눈재 제조사들이 쓰는 일반식 (A+B)÷(A×B) × 줄눈 폭 × 깊이 × 1.6 (A·B 타일 가로·세로, 깊이는 타일 두께 mm, 1.6은 줄눈재 밀도). 두께는 흔한 값으로 가정했으니 제품 두께로 다시 계산하고 10% 정도 여유를 두세요.' : 'Common grout manufacturer formula (A+B)÷(A×B) × joint width × depth × 1.6 (A, B tile sides; depth = tile thickness in mm; 1.6 = grout density). Thicknesses are typical values — recalculate with your tile and add about 10 %.'}</caption>
          <thead><tr><th>{ko ? '타일 (두께)' : 'Tile (thickness)'}</th><th>{ko ? '줄눈 2mm' : '2 mm joint'}</th><th>{ko ? '줄눈 3mm' : '3 mm joint'}</th><th>{ko ? '줄눈 5mm' : '5 mm joint'}</th></tr></thead>
          <tbody>{SIZES.map(sz => { const t = THICK[`${sz[0]}x${sz[1]}`]; return <tr key={name(sz)}><td>{name(sz)} ({t}mm)</td>{[2, 3, 5].map(j => <td key={j}>{groutKg(sz[0], sz[1], j, t).toFixed(2)}</td>)}</tr>; })}</tbody>
        </table>
      </div>

      <h3>{ko ? '주문 전에 확인할 것' : 'Before you order'}</h3>
      <ul>
        {(ko ? [
          '큰 타일일수록 자르는 장수 비율이 높아져 같은 면적이라도 여유분을 더 잡아야 합니다. 시뮬레이터에서 크기만 바꿔 장수와 자르는 장수를 비교해 보세요.',
          '시작점(모서리·가운데)과 엇배치 여부에 따라 끝 조각 크기가 달라집니다. 5cm보다 좁은 조각이 생기면 자르기 어렵고 깨지기 쉬우니 시작점을 옮겨 보세요.',
          '같은 제품이라도 생산 로트마다 색이 조금 다릅니다. 보수용으로 몇 장 남기고, 한 번에 같은 로트로 주문하세요.',
          '타일 박스 수와 파손 여유는 인테리어 자재 소요량 계산기에서 박스 단위로 계산할 수 있습니다.',
        ] : [
          'Larger tiles mean a higher share of cut pieces, so allow more spare for the same area. Change only the size in the visualizer to compare totals and cuts.',
          'The starting point (corner or centre) and any offset change the edge pieces. If a sliver under 2″ (5 cm) appears, move the starting point — narrow cuts are hard to make and break easily.',
          'Colour varies a little between production lots. Keep a few tiles for repairs and buy everything from one lot.',
          'Box counts and breakage spare can be worked out in the interior material calculator.',
        ]).map(t => <li key={t}>{t}</li>)}
      </ul>
    </section>
  );
}
