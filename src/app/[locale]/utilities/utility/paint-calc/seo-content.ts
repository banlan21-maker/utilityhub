// 하단 SEO 섹션 내용 — page.tsx(서버)에서 SeoSection 으로 그린다
import type { SeoContent } from '@/app/components/SeoSection';

export const SEO: { ko: SeoContent; en: SeoContent } = {
  ko: {
    title: '도장 계산기란?',
    description:
      '도장 계산기는 조선소 블록 도장, 철골·교량·플랜트 도장, 건축 철물 도장 현장에서 매일 하는 네 가지 계산을 한 페이지에 모은 무료 도구입니다. ① 기온·상대습도·강판 표면온도로 이슬점을 구해 지금 칠해도 되는지(표면온도 − 이슬점 3℃ 이상, 습도 85% 이하) 바로 판정하고, ② 부피 고형분과 희석률로 목표 건조 도막(DFT)에 맞는 젖은 도막(WFT) 습막 게이지 값을 구하며, ③ 도장 면적과 하도·중도·상도 사양으로 이론·실제 도포율, 필요한 도료 리터와 통 수, 잔량과 비용을 계산하고, ④ 2액형 에폭시·우레탄의 주제·경화제 양을 무게비·부피비 어느 쪽으로든 나눠 줍니다. 가사시간 타이머와 재도장 가능 시각 목록, 측정값 기록과 메신저용 복사도 들어 있습니다. 모든 결과에는 사용한 공식과 대입한 숫자를 그대로 보여 주는 "계산 근거"가 붙어 있어 검사원·감독관에게 설명하기 쉽습니다. 금속 중량 계산기에서 구한 형강·철판 도장 면적을 그대로 넘겨받을 수 있고, 계산은 모두 브라우저 안에서만 처리됩니다.',
    useCases: [
      { icon: '🌫️', title: '조선 블록 도장 전 결로 확인', desc: '이른 아침 블록 그늘면의 표면온도와 습도를 넣으면 이슬점과 차이를 바로 보여 줍니다. "측정값 기록"으로 시각별 판정을 남겨 도장 검사 일지에 옮기거나 단톡방에 보낼 수 있습니다.' },
      { icon: '📏', title: '에어리스 도장 습막 관리', desc: '시방서 DFT와 도료 부피 고형분, 시너 희석률을 넣으면 습막 게이지로 맞춰야 할 WFT를 알려 줍니다. 희석을 많이 할수록 같은 DFT를 위해 더 두껍게 칠해야 한다는 점도 숫자로 확인합니다.' },
      { icon: '🪣', title: '철골 현장 도료 물량 견적', desc: '형강 도장 면적에 하도·상도 사양과 도장 방식별 손실률을 넣으면 줄마다 필요한 리터와 18L 통 수, 잔량, 금액이 나옵니다. 금속 중량 계산기의 견적 바구니 면적을 그대로 가져올 수 있습니다.' },
      { icon: '⚖️', title: '2액형 에폭시 소분 배합', desc: '남은 주제 양만 넣어도 맞는 경화제 양을 계산하고, 저울에 올려 0을 맞춘 뒤 몇 kg까지 붓는지 누적값으로 보여 줍니다. 가사시간 타이머로 섞은 도료를 언제까지 써야 하는지도 확인합니다.' },
    ],
    steps: [
      { step: '1. 이슬점 판정부터', desc: '기온·상대습도와 함께 접촉식 표면온도계로 잰 강판 표면온도를 넣습니다. 초록(가능)·노랑(주의)·빨강(불가)과 이유가 바로 나오며, 판정 기준은 시방서에 맞게 바꿀 수 있습니다.' },
      { step: '2. 도막 두께 환산', desc: '목표 DFT 또는 측정한 WFT와 데이터시트의 부피 고형분, 희석률을 넣어 습막 게이지 목표값이나 예상 건조 도막을 구합니다. "이 두께로 소요량 계산" 버튼으로 다음 단계에 값을 넘깁니다.' },
      { step: '3. 도료 소요량 계산', desc: '도장 면적과 하도·중도·상도 줄마다 고형분·DFT·손실률·포장 단위를 넣으면 필요한 리터와 통 수가 나옵니다. 2액형이면 버튼 하나로 필요량을 혼합비 계산에 넘길 수 있습니다.' },
      { step: '4. 혼합·재도장 관리', desc: '주제:경화제 비율과 무게비·부피비, 계량 방법을 고르면 성분별 양과 저울 누적값이 나옵니다. 재도장 간격을 넣어 두면 다음 코팅 가능 시각과 최대 간격 초과 시각을 목록으로 보여 줍니다.' },
    ],
    faqs: [
      { q: '도장할 때 이슬점은 왜 중요한가요?', a: '강판 표면온도가 이슬점에 가까워지면 눈에 보이지 않는 물막이 생겨 도료가 부착되지 않거나 들뜨고, 블라스팅 직후라면 표면이 다시 녹슬어 재처리가 필요해집니다. 그래서 대부분의 시방서와 ISO 8502-4 관행은 표면온도가 이슬점보다 3℃ 이상 높을 때만 도장하도록 합니다.' },
      { q: '표면온도는 어떻게 재야 하나요?', a: '기온계가 아니라 강판에 대는 접촉식(자석식) 표면온도계로 잽니다. 철판은 밤사이 열을 잃어 이른 아침에는 기온보다 몇 도 낮은 경우가 많으므로, 그늘면·바닥 쪽·블록 안쪽처럼 가장 차가운 곳을 기준으로 재고 시간을 두고 여러 번 확인하는 것이 안전합니다.' },
      { q: '습도 85%를 넘으면 무조건 도장하면 안 되나요?', a: '85%는 일반적인 기준값이며, 제품에 따라 더 엄격하거나(80%) 완화된(90%) 기준을 두기도 합니다. 계산기에서 판정 기준을 데이터시트·시방서 값으로 바꿔 쓸 수 있습니다. 다만 습도 기준을 통과해도 표면온도와 이슬점 차이가 3℃ 미만이면 결로 위험이 있으므로 두 조건을 함께 봐야 합니다.' },
      { q: 'WFT와 DFT는 무엇이 다른가요?', a: 'WFT는 칠한 직후 젖은 상태의 두께로, 도장공이 습막 게이지로 바로 확인하는 값입니다. DFT는 용제가 날아가고 마른 뒤 남는 두께로, 시방서와 검사에서 기준이 되는 값입니다. 둘은 부피 고형분으로 연결되며 WFT = DFT × (100 + 희석률) ÷ 부피 고형분으로 환산합니다.' },
      { q: '시너를 넣으면 도막 두께가 어떻게 달라지나요?', a: '시너는 마르면서 모두 날아가므로 같은 WFT로 칠해도 DFT가 얇아집니다. 예를 들어 고형분 65% 도료에 시너 20%를 넣으면 희석 후 고형분이 약 54%로 떨어져, DFT 100µm를 맞추려면 습막을 154µm가 아니라 185µm로 올려야 합니다. 희석률 상한은 제품 데이터시트를 따릅니다.' },
      { q: '이론 도포율과 실제 도포율은 왜 다른가요?', a: '이론 도포율은 도료가 하나도 버려지지 않고 매끈한 면에 정확한 두께로 칠해졌을 때의 값입니다. 실제로는 스프레이 비산, 통과 호스에 남는 양, 거친 블라스팅 면과 형강 모서리가 더 먹는 양이 있어 붓·롤러는 약 10%, 실내 스프레이 20%, 실외 스프레이 30% 정도를 손실로 잡습니다(도료사 Resene 공개 기준).' },
      { q: '2액형 혼합비를 틀리면 어떻게 되나요?', a: '경화제가 모자라면 덜 굳어 끈적이고 내화학성·경도가 떨어지며, 넘치면 부서지기 쉽고 변색될 수 있습니다. 데이터시트 비율이 무게비인지 부피비인지 먼저 확인하고, 계량 도구가 다르면 비중으로 환산해야 합니다. 이 계산기는 저울을 쓸 때 누적 계량값까지 보여 줘 실수를 줄여 줍니다.' },
      { q: '이 계산 결과를 공식 자료로 써도 되나요?', a: '공식과 계산 과정은 공개된 표준과 도료사 자료를 따르지만, 제품마다 고형분·손실·재도장 간격·가사시간이 다르므로 결과는 참고용입니다. 실제 시공과 검사는 도료 제품 데이터시트, 공사 시방서, 감리·선급 기준을 우선해야 하며, 판정 기준도 그 값으로 바꿔 쓰시기 바랍니다.' },
    ],
  },
  en: {
    title: 'What is the Paint Calculator?',
    description:
      'The Paint Calculator brings four everyday coating calculations into one page for shipyard block painting, structural steel, bridges, plants and industrial maintenance. First, it works out the dew point from air temperature, relative humidity and the measured steel surface temperature, and tells you straight away whether you can paint — the surface must be at least 5 ℉ (3 ℃) above the dew point and humidity at or below 85 %. Second, it converts between dry film thickness (DFT) and wet film thickness (WFT) using volume solids and thinner, so the painter knows the reading to hit on a wet film gauge. Third, it turns an area and a primer, intermediate and topcoat system into theoretical and practical coverage, gallons or litres, number of cans, leftover and cost. Fourth, it splits a two-part epoxy or polyurethane into base and hardener by weight or volume, with cumulative scale readings and a pot-life timer. A recoat window list, a reading log and copy-ready text are included, every result shows the formula with your numbers plugged in, and everything runs in your browser.',
    useCases: [
      { icon: '🌫️', title: 'Pre-painting dew point checks', desc: 'Enter the surface temperature from the cold, shaded side of a block or beam along with air temperature and humidity, get the spread and a clear go or no-go, and log each reading with its time for the inspection report.' },
      { icon: '📏', title: 'Wet film control when spraying', desc: 'Turn the specified DFT, volume solids and thinner into the wet film gauge target, and see in numbers why heavy thinning means spraying thicker to reach the same dry film.' },
      { icon: '🪣', title: 'Estimating paint for steel jobs', desc: 'Put in the steel surface area with each coat’s solids, DFT and a loss factor for brush or spray, and get gallons, 5-gallon pails, leftover and cost per coat — or bring the area over from the Metal Weight Calculator.' },
      { icon: '⚖️', title: 'Mixing part kits of epoxy', desc: 'Enter only the base you have left to get the matching hardener, follow the cumulative scale readings to pour each part, and start a pot-life timer so the mix is used before it turns.' },
    ],
    steps: [
      { step: '1. Check the dew point', desc: 'Enter air temperature and relative humidity plus the steel temperature from a contact thermometer. You get green, amber or red with the reason, and you can change the limits to match your specification.' },
      { step: '2. Convert film thickness', desc: 'Enter a target DFT or a measured WFT with the volume solids and thinner from the data sheet to get the wet film target or the expected dry film, then send it to the coverage tab with one button.' },
      { step: '3. Work out the paint', desc: 'Enter the area and, for each coat, volume solids, DFT, loss and can size. You get gallons or litres and cans per coat and in total, and two-part coats can go straight to the mixing tab.' },
      { step: '4. Mix and plan recoats', desc: 'Choose the ratio, whether it is by weight or volume and how you measure, and get each component plus scale readings. Add recoat intervals to see when the next coat can go on and when the window closes.' },
    ],
    faqs: [
      { q: 'Why does the dew point matter for painting?', a: 'When steel is close to the dew point, an invisible film of moisture forms, and coating applied over it loses adhesion or blisters. Freshly blasted steel can also flash rust. That is why most specifications, following ISO 8502-4 and SSPC-PA 1, require the surface to be at least 5 ℉ (3 ℃) above the dew point.' },
      { q: 'How should I measure surface temperature?', a: 'Use a contact or magnetic surface thermometer on the steel, not an air thermometer. Steel loses heat overnight and is often several degrees colder than the air in the morning, so measure the coldest areas such as shaded faces and the underside, and check again as conditions change.' },
      { q: 'Is 85 % relative humidity a hard limit?', a: 'It is the usual default, but some products are stricter (80 %) and some allow more (90 %), so the calculator lets you change it to your data sheet or specification. Passing the humidity limit is not enough on its own: if the surface is less than 5 ℉ above the dew point there is still a condensation risk.' },
      { q: 'What is the difference between WFT and DFT?', a: 'Wet film thickness is the thickness right after application, which the painter checks with a wet film gauge. Dry film thickness is what stays after the solvent evaporates and is what the specification and inspector measure. They are linked by volume solids: WFT = DFT × (100 + thinner %) ÷ volume solids.' },
      { q: 'How does thinner change film thickness?', a: 'Thinner evaporates completely, so the same wet film gives a thinner dry film. Adding 20 % thinner to a 65 % solids paint drops the solids to about 54 %, so 4 mil DFT needs about 7.4 mil wet instead of 6.2 mil. Stay within the thinning limit on the data sheet.' },
      { q: 'Why is practical coverage lower than theoretical?', a: 'Theoretical coverage assumes no paint is wasted and the surface is perfectly smooth. Real jobs lose paint to overspray, what stays in the pail and hose, and rough blasted profiles and edges. Resene puts practical coverage at about 90 % of theoretical for brush and roller, 80 % for interior spray and 70 % for exterior spray.' },
      { q: 'What happens if a two-part mix ratio is wrong?', a: 'Too little hardener leaves the film soft and tacky with poor chemical resistance; too much can make it brittle or discoloured. Check whether the data sheet gives the ratio by weight or by volume and convert with specific gravity if you measure the other way. The cumulative scale readings help avoid pouring mistakes.' },
      { q: 'Can I use these results as official data?', a: 'The formulas follow published standards and manufacturer guidance, but solids, losses, recoat intervals and pot life differ by product, so treat the results as a guide. The product data sheet, the project specification and the inspector’s requirements always take priority, and you can set the limits to match them.' },
    ],
  },
};
