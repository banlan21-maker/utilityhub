// 하단 SEO 섹션 내용 — page.tsx(서버)에서 SeoSection 으로 그린다
import type { SeoContent } from '@/app/components/SeoSection';

export const SEO: { ko: SeoContent; en: SeoContent } = {
  ko: {
    title: '형강 절단 배치 계산기란?',
    description:
      '형강 절단 배치 계산기는 H빔, 앵글, 찬넬, 각파이프, 강관, 환봉, 평철처럼 길이로 파는 자재를 몇 본 사서 어떻게 잘라야 가장 덜 버리는지 계산하는 무료 도구입니다. 규격과 부재 길이, 수량을 넣으면 규격별로 필요한 원자재 본수, 1본마다 자르는 순서와 남는 길이를 그림으로 보여 줍니다. 원자재는 6m·10m·12m 같은 기성 길이를 여러 개 골라 섞어 쓰게 할 수도 있고, 주문 제작 길이 범위를 주면 몇 mm로 주문할 때 가장 덜 버리는지 세 가지 후보를 비교해 줍니다. 톱날 두께, 끝단 정리, 재사용할 최소 잔재 길이를 넣으면 실제 톱질 조건 그대로 계산하고, 원자재 총중량과 절단 후 부재 중량, 재사용 잔재와 고철 중량, 수율까지 함께 나옵니다. 가지고 있는 토막을 먼저 쓰거나, 원자재보다 긴 부재를 이어붙이거나, 양끝을 사선으로 자르는 부재를 맞대어 배치하는 조건도 필요할 때만 켤 수 있습니다. 배치가 수학적으로 더 줄일 수 없는 결과인지, 정해진 시간 안에 찾은 최선인지도 구분해 표시합니다. 결과는 톱 작업자에게 바로 줄 수 있는 PDF 절단 지시서와 견적·발주에 쓰는 엑셀 파일로 내려받을 수 있습니다. 가입 없이 쓰고, 입력한 내용은 서버로 보내지 않고 브라우저 안에서만 계산합니다.',
    useCases: [
      { icon: '🏗️', title: '철골·가대 제작 자재 발주', desc: '도면에서 뽑은 부재 목록을 엑셀에서 복사해 붙여넣으면 규격별로 나눠 H빔 10m 몇 본, 앵글 6m 몇 본이 필요한지 바로 나옵니다. 발주 중량도 같은 화면에서 확인합니다.' },
      { icon: '🪚', title: '톱 작업자용 절단 지시서', desc: '1본마다 어떤 부재를 몇 개 자르고 얼마가 남는지 그림과 부재 번호로 정리한 PDF를 인쇄합니다. 본마다 확인 칸이 있어 끝낸 것을 표시하며 작업할 수 있습니다.' },
      { icon: '📏', title: '기성 길이와 주문 길이 비교', desc: '아래 예시처럼 같은 15본이라도 12m 대신 11.4m로 주문하면 총 9m를 덜 살 수 있습니다. 주문 가능한 범위와 간격을 넣고 본수와 수율을 나란히 비교합니다.' },
      { icon: '⚖️', title: '견적과 고철 중량 정리', desc: '원자재 중량, 절단 후 부재 중량, 재사용 잔재와 고철을 나눠 보여 주므로 자재비 견적과 제작 중량, 고철 처리 수량을 한 번에 뽑을 수 있습니다.' },
    ],
    steps: [
      { step: '1. 규격과 원자재 길이 고르기', desc: '종류를 고르고 KS 규격 목록에서 선택하거나 치수를 직접 넣습니다. 기성 길이는 실제로 살 수 있는 것을 모두 고르고, 주문 제작이면 가장 짧은 길이와 긴 길이, 간격을 적습니다.' },
      { step: '2. 부재 길이와 수량 넣기', desc: '부재마다 길이와 수량을 적습니다. 목록이 길면 엑셀에서 규격, 길이, 수량, 부재번호 순서로 복사해 붙여넣으세요. 규격이 같은 줄끼리 자동으로 묶습니다. 사선 부재는 부재번호 뒤에 왼쪽과 오른쪽 각도를 45°처럼 적으면 됩니다.' },
      { step: '3. 절단 조건 확인', desc: '보유 잔재, 이어붙이기, 사선 절단이 필요하면 규격 카드 아래 추가 조건에서 켭니다. 쓰는 톱의 날 두께와 끝단 정리 길이, 다시 쓸 최소 잔재 길이를 넣습니다. 톱날 두께는 자를 때마다 한 번씩 빠지므로 짧은 부재가 많을수록 본수에 영향을 줍니다.' },
      { step: '4. 배치 확인 후 내려받기', desc: '필요 본수와 본별 배치, 중량, 수율을 확인하고 PDF 절단 지시서나 엑셀로 내려받습니다. 입력한 내용은 이 브라우저에 저장되어 다시 열어도 그대로 있습니다.' },
    ],
    faqs: [
      { q: '형강 네스팅이 무엇인가요?', a: '길이가 정해진 원자재 한 본에 여러 부재를 어떤 조합으로 넣어 자를지 정하는 일입니다. 같은 부재 목록이라도 긴 것부터 차례로 자르는 것과 조합을 바꿔 자르는 것의 필요 본수가 다를 수 있습니다. 이 도구는 가능한 조합을 비교해 원자재 총길이가 가장 적은 배치를 찾고, 총길이가 같으면 본수가 적고 남는 토막이 길게 모이는 쪽을 고릅니다.' },
      { q: '"최적 확인됨"과 "시간 안에 찾은 최선"은 어떻게 다른가요?', a: '"최적 확인됨"은 고른 원자재 길이와 절단 조건에서 원자재 총길이를 더 줄일 수 없다는 것이 계산으로 확인된 결과입니다. "시간 안에 찾은 최선"은 부재 종류가 많아 정해진 시간 안에 증명까지는 못 한 결과이며, 이론상 최소 길이를 함께 보여 주므로 차이가 얼마나 되는지 직접 판단할 수 있습니다.' },
      { q: '톱날 두께와 끝단 정리는 얼마로 넣어야 하나요?', a: '쓰는 톱의 날 포장이나 설명서에 적힌 절단 폭을 넣는 것이 가장 정확하고, 모르면 토막을 하나 잘라 줄어든 길이를 재면 됩니다. 끝단 정리는 원자재 끝이 휘었거나 직각이 아니어서 먼저 잘라 버리는 길이로, 한 본에서 버리는 양끝 합계를 넣습니다. 정리하지 않고 바로 쓰면 0으로 두세요.' },
      { q: '원자재 중량과 부재 중량은 왜 다른가요?', a: '원자재 중량은 사 오는 전체 길이의 무게이고, 부재 중량은 자르고 난 뒤 실제로 쓰는 부재만의 무게입니다. 그 차이는 다시 쓸 수 있는 잔재, 짧아서 고철이 되는 토막, 톱밥과 끝단 정리로 나눠 표시합니다. 자재비 견적에는 원자재 중량을, 제작·운반·인양 검토에는 부재 중량을 보면 됩니다.' },
      { q: '원자재보다 긴 부재도 계산할 수 있나요?', a: '처음에는 배치하지 않고 따로 알려 줍니다. 추가 조건에서 "긴 부재 이어붙이기"를 켜면 이음 수가 가장 적게 나누고, 조각마다 A1-1, A1-2처럼 번호를 붙여 절단 지시서에 넣습니다. 조각 최소 길이와 용접 틈은 직접 정합니다. 이음을 둘 수 있는 부재인지, 어디에 둘지는 구조 설계자와 승인된 시공상세도로 확인해야 합니다. 이 도구가 정한 이음 위치는 자재를 덜 쓰는 위치일 뿐입니다.' },
      { q: '창고에 남은 토막을 먼저 쓰게 할 수 있나요?', a: '규격 카드의 추가 조건에서 "보유 잔재 먼저 쓰기"를 켜고 토막 길이와 개수를 넣으면 됩니다. 무조건 토막부터 채우는 것이 아니라 새로 사는 자재가 가장 적어지는 쪽으로 토막을 고르고, 쓰지 않아도 결과가 같은 토막은 남겨 둡니다. 결과에는 새 자재 본수와 쓴 토막이 따로 나오고, 남는 길이가 다시 쓸 만한지도 표시합니다.' },
      { q: '사선 절단은 각도와 길이를 어떻게 넣나요?', a: '직각으로 자르면 0°, 45° 맞댐이면 45로 넣습니다. 톱 눈금이 직각을 90°로 적는 기종이면 90에서 눈금 값을 뺀 숫자를 넣으세요. 길이는 가장 긴 모서리 길이입니다. 양끝이 사다리꼴처럼 서로 반대로 기운 부재와 평행하게 기운 부재를 구분해 고르면, 뒤집거나 맞대어 버리는 양을 줄이고 위아래 모서리의 표시 위치를 mm로 알려 줍니다.' },
    ],
  },
  en: {
    title: 'What is the Steel Cut List Optimizer?',
    description:
      'This cut list optimizer works out how many stock lengths of steel to buy and how to cut each one with the least waste. Enter the section, the part lengths and the quantities, and it returns the bars needed for each section, a drawing of every bar with its cuts and leftover, and the weight of the stock, finished parts, remnants and scrap. You can let it mix several standard lengths, such as 20, 40 and 60 ft, or give a range for cut-to-order material and compare the three best order lengths. Saw kerf, end trim and the shortest remnant worth keeping are part of the calculation, so the plan matches what happens at the saw. When a job calls for it, you can also use up remnants you already have, splice parts that are longer than the stock, or nest mitered ends against each other. Lengths can be typed the way they appear on drawings, like 12\' 6 1/2, or in millimeters. AISC names such as W8x31 or C8x11.5 carry their weight per foot in the name, and angles, HSS, pipe, flat and round bar are weighed from their dimensions. Each plan is labeled as proven optimal or as the best found in the time allowed, together with the theoretical minimum. Download a PDF cutting plan for the shop or an Excel file for purchasing. There is no sign-up, and your parts list stays in your browser.',
    useCases: [
      { icon: '🏗️', title: 'Buying steel for a frame or platform', desc: 'Paste the bill of materials from Excel and get the number of 20, 40 or 60 ft lengths to order for every section, along with the total weight your supplier will quote.' },
      { icon: '🪚', title: 'Cutting plan for the saw', desc: 'Print a PDF that lists each bar with its part marks, lengths, number of cuts and leftover, plus a box to tick once that bar is done, so nobody has to work it out at the saw.' },
      { icon: '📏', title: 'Standard or cut-to-order lengths', desc: 'When one part length repeats, a custom order length can waste far less than standard stock. Enter the range your supplier offers and compare bar count and yield side by side.' },
      { icon: '⚖️', title: 'Estimating weight and scrap', desc: 'Stock weight, finished part weight, reusable remnants and scrap are listed separately, which covers the material quote, the shipping weight and the scrap value in one pass.' },
    ],
    steps: [
      { step: '1. Choose the section and stock lengths', desc: 'Pick a shape and type its size, or choose “By name” and enter something like W8x31. Then select every stock length you can really buy, or set a range for cut-to-order bars.' },
      { step: '2. Add part lengths and quantities', desc: 'Type each length and quantity, or paste rows from Excel in the order section, length, quantity, mark. Rows that share a section are grouped into one list automatically. For miters, add both angles after the mark, written like 45°.' },
      { step: '3. Set kerf, trim and extra options', desc: 'Turn on remnants, splicing or miter cuts under More options if you need them. Then enter the width your blade removes, how much you square off each bar before the first part, and the shortest leftover you would put back on the rack for a later job.' },
      { step: '4. Check the plan and download it', desc: 'Review the bars needed, the layout of each bar, the weights and the yield, then save the PDF or Excel file. Your entries are kept in this browser for the next visit.' },
    ],
    faqs: [
      { q: 'What does a cut list optimizer do?', a: 'It decides which parts to cut from which bar so the total length of steel you buy is as small as possible. This is known as the one-dimensional cutting stock problem. Cutting the longest parts first is a good habit, but it can still need an extra bar. The tool compares combinations, and when two plans use the same length it prefers fewer bars and longer leftovers.' },
      { q: 'What do “Proven optimal” and “Best found in time” mean?', a: '“Proven optimal” means no plan can use less total stock with the lengths and saw settings you entered. With many different part lengths, a proof can take too long, so the tool shows the best plan it found along with the theoretical minimum. If the two numbers are close, there is little left to gain by searching further.' },
      { q: 'How much saw kerf should I allow?', a: 'Use the kerf printed on your blade or listed by its maker, since band saw blades are thinner than abrasive wheels and cold saw blades. If you are not sure, cut a short piece from a measured bar, then compare the total length before and after. Kerf is lost on every cut, so it matters most when a bar is divided into many short parts.' },
      { q: 'Can it mix 20 ft and 40 ft stock?', a: 'Yes. Select every length you can buy and the tool finds the mix that uses the least total steel, which often means mostly long bars plus one short one. It minimizes length, not price, so if your supplier charges a different rate for certain lengths, run the plan once with each option and compare the totals.' },
      { q: 'What if a part is longer than the stock?', a: 'By default it is reported separately and left out of the plan. Turn on “Splice long parts” and the tool divides it with as few joints as possible, marks the pieces A1-1, A1-2 and so on, and lists them in the cutting plan. You set the shortest piece and the weld gap. The joint positions only save material. Whether a splice is allowed, and where, has to be approved by the engineer of record and shown on the shop drawings.' },
      { q: 'Can I use leftover pieces before buying new steel?', a: 'Yes. Turn on “Use remnants first” in the section card and enter the length and count of each piece on your rack. The tool does not simply fill remnants first. It picks the ones that reduce what you have to buy, and leaves a piece alone when using it would not help. New bars and used remnants are listed separately in the result, the PDF and the Excel file.' },
      { q: 'How do I enter miter angles and lengths?', a: 'A square cut is 0° and a standard picture-frame miter is 45°. Some saws mark a square cut as 90°, so on those subtract the scale reading from 90. Enter the length along the longest edge, often called the long point. Then choose whether the two ends lean opposite ways or run parallel, and the plan gives the marking positions for the top and bottom edges.' },
    ],
  },
};
