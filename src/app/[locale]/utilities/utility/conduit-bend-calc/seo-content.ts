// 하단 SEO 섹션 내용 — page.tsx(서버)에서 SeoSection 으로 그린다
import type { SeoContent } from '@/app/components/SeoSection';

export const SEO: { ko: SeoContent; en: SeoContent } = {
  ko: {
    title: '전선관 벤딩 계산기란?',
    description:
      '전선관 벤딩 계산기는 손 벤더로 EMT·후강·박강 전선관을 구부릴 때 "관 끝에서 몇 mm에 표시하고, 벤더의 어느 표시에 맞춰 몇 도 꺾는지"를 바로 알려 주는 무료 현장 도구입니다. 장애물을 비켜 한 단 올리는 오프셋은 높이와 각도(10°·22.5°·30°·45°·60°)로 두 표시 사이 거리와 관이 짧아지는 줄어듦을 계산하고, 장애물까지 거리를 넣으면 줄어듦을 더한 실제 표시 위치를 줍니다. 옆과 위로 동시에 비키는 롤링 오프셋, 배관 위를 타고 넘는 3점 새들(45°/22.5°, 60°/30°), 덕트·보를 넘는 4점 새들, 공제값으로 계산하는 90° 세우기와 백투백까지 한 페이지에서 다룹니다. 결과마다 꺾기 전 관에 표시할 곳과 꺾은 뒤 모양을 그림으로 보여 주고, 관을 180° 돌리는 순서까지 작업 순서로 적어 처음 벤딩하는 사람도 따라 할 수 있습니다. 배수와 줄어듦은 벤더 제조사 표 값(Gardner Bender·Klein Tools)을 기본으로 쓰고 정확한 삼각값으로 바꿀 수 있으며, 인치(1/16 분수)와 mm를 모두 지원합니다.',
    useCases: [
      { icon: '🧱', title: '벽체 박스로 들어가는 오프셋', desc: '노출 배관이 벽면을 따라오다 박스 높이만큼 들어가야 할 때, 높이 25mm·30°처럼 넣으면 두 표시 위치와 줄어듦이 나옵니다. 장애물 쪽으로 재는지, 관 끝 기준점에서 시작하는지에 따라 표시가 달라지는 것도 함께 정리됩니다.' },
      { icon: '🔧', title: '배관 위를 넘는 3점 새들', desc: '천장 안에서 소방 배관이나 다른 전선관을 타고 넘어야 할 때 장애물 높이와 관 끝에서 가운데까지 거리만 넣으면, 가운데 45°와 양쪽 22.5° 표시 세 곳이 바로 나옵니다.' },
      { icon: '📦', title: '덕트·보를 넘는 4점 새들', desc: '폭이 넓은 덕트나 보를 넘을 때 높이·폭·앞면까지 거리로 네 표시를 계산하고, 윗부분이 장애물 폭만큼 평평하게 지나가는지 완성 모양 그림으로 확인합니다.' },
      { icon: '📐', title: '분전반·박스 아래 90° 세우기', desc: '바닥에서 분전반으로 올라가는 스텁업은 원하는 높이에서 벤더 공제값을 빼서 표시합니다. 두 번째 90°를 반대로 꺾는 백투백 거리도 별표 기준으로 함께 적어 줍니다.' },
    ],
    steps: [
      { step: '1. 단위와 벤딩 종류 고르기', desc: '인치 또는 mm를 고르고 오프셋·3점 새들·4점 새들·90° 세우기 중 하나를 고릅니다. 인치는 12 3/8처럼 분수로 넣어도 되고, 단위를 바꾸면 넣어 둔 값이 자동 환산됩니다.' },
      { step: '2. 현장 치수 넣기', desc: '비킬 높이, 관 끝에서 장애물(또는 가운데·앞면)까지 거리, 각도를 넣습니다. 90°는 쓰는 벤더의 공제값을 고르거나 몸통에 찍힌 값을 직접 넣습니다.' },
      { step: '3. 표시 위치 확인', desc: '①②③④ 표시가 관 끝에서 몇 mm인지, 벤더 화살표·별표·가운데 표시 중 어디에 맞추는지 큰 글씨로 나옵니다. 그림 ①은 곧은 관의 표시, 그림 ②는 꺾은 뒤 모양입니다.' },
      { step: '4. 작업 순서대로 꺾기', desc: '아래 작업 순서대로 표시를 맞추고 꺾은 뒤, 관을 정확히 180° 돌려 다음 꺾임을 합니다. "표시 위치 복사"로 결과를 메모나 단톡방에 남길 수 있습니다.' },
    ],
    faqs: [
      { q: '오프셋 배수는 왜 30°가 2.0인가요?', a: '두 꺾임 사이 사선 길이는 오프셋 높이를 sin(각도)로 나눈 값이라 배수 = 1 ÷ sin θ입니다. sin 30° = 0.5라서 배수가 정확히 2.0이고, 45°는 1.414, 60°는 1.155, 22.5°는 2.613, 10°는 5.759입니다. 벤더에는 이를 반올림해 6.0·2.6·2.0·1.4·1.2로 찍어 둡니다.' },
      { q: '줄어듦(shrink)은 언제 더해야 하나요?', a: '관을 꺾으면 사선 구간만큼 진행 방향 길이가 짧아집니다. 관 끝에서 장애물 쪽으로 재면서 작업하면 이 줄어듦만큼 오프셋이 장애물 앞에서 끝나 버리므로 표시에 더해야 합니다. 반대로 관 끝 쪽 기준점에서 오프셋을 시작하면 줄어듦은 관 반대쪽 끝으로 가므로 더하지 않습니다.' },
      { q: '벤더 표 값과 정확한 삼각값 중 무엇을 써야 하나요?', a: '현장에서는 벤더 몸통에 찍힌 표 값을 많이 씁니다. 실제 벤더는 관을 한 점이 아니라 반지름을 따라 구부리므로, 제조사가 그 차이를 감안해 반올림한 값이기 때문입니다. 계산기는 표 값을 기본으로 쓰고, 정확값으로 바꾸면 차이가 바로 보입니다. 10°에서 차이가 가장 큽니다(6.0 대 5.76).' },
      { q: '90° 공제값(take-up)은 어디서 확인하나요?', a: '공제값은 벤더 머리(슈)마다 정해져 있어 대부분 몸통에 찍혀 있습니다. Gardner Bender 표 기준으로 EMT 1/2인치 5인치(127mm), 3/4인치 6인치, 1인치 8인치이며, 같은 머리로 구부리는 후강 관은 공제값이 같습니다. 찍힌 값이 없으면 시험 관을 한 번 꺾어 실제 높이에서 표시까지 거리를 재면 됩니다.' },
      { q: '3점 새들 가운데 표시는 왜 화살표가 아닌가요?', a: '3점 새들의 가운데 45° 꺾임은 꺾임의 한가운데가 장애물 꼭대기에 오도록 벤더의 가운데 표시(눈물방울·노치)에 맞춥니다. 양쪽 22.5° 꺾임은 오프셋처럼 화살표에 맞춥니다. Klein Tools 표의 2.5배 배수와 3/16 줄어듦은 이 방식을 기준으로 한 값입니다.' },
    ],
  },
  en: {
    title: 'What is the Conduit Bending Calculator?',
    description:
      'The Conduit Bending Calculator tells you exactly where to mark EMT, IMC or rigid conduit and which bender mark to line it up with, for the four bends electricians make every day. For offsets, enter the depth and bend angle (10°, 22.5°, 30°, 45° or 60°) and it returns the distance between bends and the shrink; add the distance to the obstruction and it places both marks with the shrink already added, or measures from a fixed start point when you are working away from the obstruction. Rolling offsets are handled with the true-offset diagonal and the roll angle. Three-point saddles (45°/22.5° and 60°/30°) use the Klein Tools saddle chart, four-point saddles are laid out as two offsets around the obstruction width, and 90° stubs subtract the bender take-up, with an optional back-to-back length measured to the star. Every result shows the marks on the straight conduit, a drawing of the finished bend over the obstruction, and step-by-step instructions including when to spin the conduit 180°. Multipliers and shrink default to the bender chart values printed by Gardner Bender and Klein, with exact trigonometry one click away. Work in inches with 1/16″ fractions (type 12 3/8 or 4\' 2) or in millimetres, and copy the marks to your phone.',
    useCases: [
      { icon: '🧱', title: 'Box offsets along a wall', desc: 'Surface conduit running along a wall needs to kick in to a box. Enter the depth and 30° and you get the two marks and the shrink, measured toward the box so the offset finishes right at the box face.' },
      { icon: '🔧', title: 'Saddle over a pipe', desc: 'Crossing a sprinkler line or another conduit above the ceiling? Enter the obstruction height and the distance to its center for the 45° center mark and both 22.5° side marks.' },
      { icon: '📦', title: 'Four-point saddle over duct or beam', desc: 'For wide obstructions, height, width and the distance to the near face give all four marks, and the finished-shape drawing shows the top running flat across the full width.' },
      { icon: '📐', title: 'Stub-ups and back-to-back 90s', desc: 'Panel and box stubs subtract the bender take-up from the stub height. Add a back-to-back length and the calculator tells you to measure it from the back of the first 90 and use the star.' },
    ],
    steps: [
      { step: '1. Pick units and the bend', desc: 'Choose inches or millimetres, then Offset, 3-point saddle, 4-point saddle or 90° stub-up. Inches accept fractions like 12 3/8 or 4\' 2, and switching units converts what you typed.' },
      { step: '2. Enter the field measurements', desc: 'Type the offset depth or obstruction height, the distance from the conduit end to the obstruction (face or center), and the angle. For a 90, pick your bender size or type the take-up stamped on it.' },
      { step: '3. Read the marks', desc: 'Marks ① to ④ appear in large type with the distance from the end and the bender mark to use — arrow, star or center-of-bend. Drawing ① shows the straight conduit, drawing ② the finished bend.' },
      { step: '4. Bend in order', desc: 'Follow the step list: set each mark, bend, and spin the conduit exactly 180° between bends so it stays in one plane. Use Copy marks to text the numbers to yourself or your crew.' },
    ],
    faqs: [
      { q: 'Why is the 30° offset multiplier 2?', a: 'The distance between bends is the hypotenuse of the offset triangle, so it equals depth ÷ sin(angle). The multiplier is 1 ÷ sin θ, and sin 30° is exactly 0.5, giving 2.0. It is 1.414 at 45°, 1.155 at 60°, 2.613 at 22.5° and 5.759 at 10°; benders print these rounded to 1.4, 1.2, 2.6 and 6.0.' },
      { q: 'When do I add shrink to an offset?', a: 'Only when you measure toward the obstruction. The bends take up length, so if you measured from the conduit end to the obstruction, the offset would finish short of it unless you add the shrink to that measurement. When the offset starts at a fixed point near the end and you work away from it, the shrink goes to the far end of the stick instead.' },
      { q: 'Bender chart values or exact trig — which should I use?', a: 'Most electricians use the multipliers and shrink stamped on the bender, because the manufacturer rounded them with the real bend radius in mind rather than treating each bend as a sharp point. The calculator uses chart values by default and shows the exact figures next to them; the biggest difference is at 10° (6.0 versus 5.76).' },
      { q: 'What take-up should I use for a 90° stub?', a: 'Take-up (deduct) belongs to the bender shoe and is usually stamped on it. The Gardner Bender chart lists 5″ for 1/2″ EMT, 6″ for 3/4″, 8″ for 1″ and 12″ for 1-1/4″, and rigid sizes bent in the same shoe share those values. If yours is not marked, bend a test stub and measure from the mark to the back of the bend.' },
      { q: 'Why does the 3-point saddle center mark use the center-of-bend mark?', a: 'The 45° center bend has to peak right over the obstruction, so its mark goes on the bender\'s center-of-bend mark (teardrop or notch), while the two 22.5° side bends use the arrow like an offset. The Klein Tools 2-1/2 multiplier and 3/16″-per-inch shrink assume exactly that layout.' },
    ],
  },
};
