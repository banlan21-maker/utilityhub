// 사용자에게 보이는 업데이트 기록 — 첫 화면 전광판과 "이번 달 개선" 숫자가 여기서 나온다.
// 도구를 새로 만들거나 눈에 띄게 고치면 맨 위에 한 줄 추가한다 (docs/STRATEGY.md 기록과 함께).
// href 는 로케일 없는 도구 경로 (tools-registry 의 href).

export type ChangeType = 'new' | 'update' | 'fix';

export interface ChangeEntry {
  date: string; // YYYY-MM-DD (한국 시간)
  type: ChangeType;
  href: string;
  ko: string;
  en: string;
}

export const CHANGELOG: ChangeEntry[] = [
  { date: '2026-12-17', type: 'update', href: '/utilities/utility/cable-tray-calc', ko: '케이블 트레이 가공 계산기 — 현장용 절단 치수표 인쇄(A4·레터 한 장): 입력값, 꺾임 두 곳 V-컷·일자 절개 치수, 마킹 간격, 전개도, 지지점', en: 'Cable Tray Bend Calculator — printable one-page cut sheet (A4/Letter) with inputs, both bend cuts, marking distance, flat pattern and supports' },
  { date: '2026-12-10', type: 'fix', href: '/utilities/lifestyle/camping-power-calc', ko: '캠핑 전력 계산기 — 전기장판 값을 소비자원 8개 제품 실측 평균(137W)으로, 변환 효율 75%(독립 측정) 선택 추가', en: 'Camping Power Calculator — heating pad now uses the measured 8-product average (137 W); optional 75% efficiency from independent tests' },
  { date: '2026-12-10', type: 'new', href: '/utilities/lifestyle/camping-power-calc', ko: '캠핑 전력 계산기 — 보조배터리·파워뱅크·전기차 V2L로 전기장판·캠핑 냉장고 몇 시간, 라벨 숫자만 넣으면 계산, 제품별 소비전력 근거표', en: 'Camping Power Calculator — power bank, power station and EV runtime for fridges, blankets and lights, with sourced appliance watts' },
  { date: '2026-12-10', type: 'fix', href: '/utilities/utility/conduit-bend-calc', ko: '전선관 벤딩 계산기 — 롤링 오프셋·백투백·4점 새들 작업 순서 문장 정리, 휴대폰 따옴표(″) 입력 인식, 휴대폰 그림 높이 글자 잘림 수정', en: 'Conduit Bending Calculator — clearer rolling offset, back-to-back and 4-point saddle steps, smart-quote inch input, phone drawing label fix' },
  { date: '2026-12-10', type: 'fix', href: '/utilities/utility/wire-size-calc', ko: '전선 굵기 계산기 — 트레이 회로 12개 이상 보정계수(0.72) 표시, 옥내 최소 굵기(2.5sq)보다 가는 1.5sq 차단기 값에 안내 표시', en: 'Wire Size Calculator — tray correction factors shown for 12+ circuits, note on 1.5 mm² below the indoor minimum' },
  { date: '2026-12-10', type: 'new', href: '/utilities/utility/conduit-bend-calc', ko: '전선관 벤딩 계산기 — 오프셋·롤링 오프셋·3점/4점 새들·90° 세우기 표시 위치, 줄어듦·공제값, 그림과 작업 순서', en: 'Conduit Bending Calculator — offset, rolling offset, 3- and 4-point saddle and 90° stub marks with shrink, take-up, drawings and steps' },
  { date: '2026-12-10', type: 'update', href: '/utilities/utility/cable-tray-calc', ko: '케이블 트레이 가공 계산기 — 인치·피트 입력 추가(미국 규격 폭 6~36인치·레일 3~7인치), 치수는 1/16인치 분수와 mm 함께 표시', en: 'Cable Tray Bend Calculator — enter rise, run and tray size in inches and feet; cuts shown to the nearest 1/16″ with mm alongside' },
  { date: '2026-12-10', type: 'update', href: '/utilities/utility/wire-size-calc', ko: '전선 굵기 계산기 — 1.5~300sq 허용전류표(HFIX·CV·비닐, 단상·3상, 공사방법별), 굵기별 최대 차단기, 온도·회로 수 보정계수', en: 'Wire Size Calculator — Korean KEC ampacity tables by mm² size, max breaker per size and correction factors (Korean page)' },
  { date: '2026-12-10', type: 'update', href: '/utilities/utility/pyeong-calc', ko: '평수 계산기 — 1~100평 환산표, 아파트 평형별 공급·전용면적, 10,000평까지 에이커·헥타르, ㎡·ft² → 평 표', en: 'Pyeong Converter — 1–100 pyeong chart, Korean apartment sizes in usable sq ft, land up to 10,000 pyeong in acres' },
  { date: '2026-12-10', type: 'update', href: '/utilities/utility/cable-tray-calc', ko: '케이블 트레이 가공 계산기 — 레일 높이·각도별 V-컷 폭, 일자 절개 틈, 오프셋 V-컷, 오프셋 배수 기준표', en: 'Cable Tray Bend Calculator — bend chart in inches: V-cut widths, slit gaps, offset V-cuts and offset multipliers' },
  { date: '2026-12-05', type: 'fix', href: '/utilities/utility/paint-calc', ko: '도장 계산기 — 손실률 칸을 비우면 NaN이 보이던 문제, 희석률 빈칸은 0으로, ℉ 화면 판정 경계 정리', en: 'Paint Calculator — no more NaN when the loss field is empty, blank thinner counts as 0, ℉ verdicts match the shown spread' },
  { date: '2026-12-05', type: 'update', href: '/utilities/security/peek-proof', ko: '어깨너머 시선 차단 에디터 — 긴 문장 자동 줄바꿈, 위·아래 줄 살짝 흐리게(끄기 가능), 다른 창으로 가면 자동 가리기, 입력 없으면 가리기', en: 'Shoulder-Surfing Blocker — long lines wrap, lines above and below lightly blurred (optional), auto-blur when you switch windows or stop typing' },
  { date: '2026-12-05', type: 'update', href: '/utilities/design/tile-visualizer', ko: '욕실 타일 시뮬레이터 — 크기별 1㎡ 장수, 벽·바닥 한 면 장수와 자르는 장수, 줄눈재 소요량 기준표', en: 'Bathroom Tile Visualizer — tiles per m², per-wall counts and cuts, grout quantity charts' },
  { date: '2026-12-05', type: 'update', href: '/utilities/lifestyle/coffee-yield-calc', ko: '커피 브루잉 수율 계산기 — 원두량별 물 양, 핸드드립·에스프레소 추출 수율 기준표', en: 'Coffee Brew Yield Calculator — water by dose, filter and espresso extraction yield charts' },
  { date: '2026-12-05', type: 'update', href: '/utilities/lifestyle/pet-calorie', ko: '반려동물 칼로리 계산기 — 개·고양이 체중별 하루 칼로리 기준표', en: 'Pet Calorie Calculator — daily calorie charts for dogs and cats by weight' },
  { date: '2026-12-05', type: 'fix', href: '/utilities/document/pdf-ocr', ko: 'PDF 검색 변환기 — 품질별 해상도·글자 크기 기준표, 표준 품질 결과 크기 예상 오류 수정', en: 'PDF OCR — resolution and text size chart, fixed the file size estimate for Standard quality' },
  { date: '2026-12-05', type: 'new', href: '/utilities/utility/paint-calc', ko: '도장 계산기 — 이슬점 도장 판정, 도막 두께 WFT·DFT, 도료 소요량·통 수, 2액형 혼합비, 재도장 시각', en: 'Paint Calculator — dew point check, WFT/DFT, paint coverage and cans, two-part mixing, recoat window' },
  { date: '2026-12-05', type: 'update', href: '/utilities/utility/metal-weight-calc', ko: '금속 중량 계산기 — 도장 면적으로 바로 도료 소요량 계산 (도장 계산기 연결)', en: 'Metal Weight Calculator — send the paint area straight to the Paint Calculator' },
  { date: '2026-12-05', type: 'fix', href: '/utilities/utility/cable-tray-calc', ko: '케이블 트레이 가공 계산기 — 일자 절개 틈 값 정정, 가공할 수 없는 치수·단위 착각 안내', en: 'Cable Tray Calculator — corrected slit gap value, warnings for impossible dimensions and unit mix-ups' },
  { date: '2026-12-05', type: 'update', href: '/utilities/utility/cable-tray-calc', ko: '케이블 트레이 가공 계산기 — 표시·자르기·접기·연결판까지 8단계 3D 작업 순서, 꺾임 이름을 시작·끝으로', en: 'Cable Tray Calculator — 8-step 3D work sequence from marking to splice plates, bends named start and end' },
  { date: '2026-12-05', type: 'update', href: '/utilities/utility/piping-calc', ko: '배관 계산기 — 실제 비율 관 단면도, 행거·치수선이 들어간 배수 구배 도면', en: 'Pipe Calculator — to-scale pipe cross-section and a dimensioned drain slope drawing' },
  { date: '2026-11-21', type: 'fix', href: '/utilities/utility/grid-poker', ko: '그리드 포커 — 한 달 내내 같던 카드를 매일 새로 섞기, 등급 표시, 하던 판 자동 저장, 줄별 점수', en: 'Grid Poker — cards now really change daily, grades, auto-saved board, live line scores' },
  { date: '2026-11-21', type: 'fix', href: '/utilities/utility/persona-build', ko: '페르소나 카드 — 선택지 순서 섞기, 캐릭터에 따라 최선의 답이 달라지는 점수, 고른 이유 표시', en: 'Persona Build — shuffled choices, scoring that depends on your character, reasons shown after each pick' },
  { date: '2026-11-21', type: 'fix', href: '/utilities/finance/vat-calc', ko: '부가세·에어컨 평형·평수 계산기 — 휴대폰에서 계산 종류 메뉴가 겹쳐 보이던 문제 수정', en: 'VAT, AC size and pyeong calculators — mode tabs no longer overlap on phones' },
  { date: '2026-11-21', type: 'new', href: '/utilities/document/sign-stamp-maker', ko: '싸인·도장 이미지 만들기 — 도장 사진 배경 제거, 싸인 그리기, 이름 도장, 투명 PNG', en: 'Signature & Stamp Maker — draw, type or extract a transparent PNG signature' },
  { date: '2026-11-21', type: 'update', href: '/utilities/finance/invoice-maker', ko: '견적서 메이커 — 발행인 이름 옆 (인) 자리에 도장·싸인 이미지 넣기', en: 'Invoice Maker — add your signature or stamp next to your name' },
  { date: '2026-11-21', type: 'update', href: '/utilities/construction', ko: '건설·현장 카테고리 신설 — 전선·배관·콘크리트·줄걸이 등 현장 계산기 13개를 한곳에', en: 'New Construction & Trades category — 13 field calculators for wiring, piping, concrete and rigging' },
  { date: '2026-11-21', type: 'update', href: '/utilities/finance/salary-calc', ko: '연봉 실수령액 계산기 — 2027년 4대보험 요율·최저시급 선택, 10원 단위 계산 오차 수정', en: 'Salary Take-Home Calculator — 2027 insurance rates and minimum wage, rounding fix' },
  { date: '2026-11-21', type: 'new', href: '/utilities/finance/menu-cost-breakeven', ko: '손익분기점·원가율 계산기 — 메뉴 원가, 추천 판매가, 하루에 손님 몇 명이 와야 본전인지', en: 'Menu Cost & Break-even Calculator — food cost %, suggested price, customers a day to break even' },
  { date: '2026-11-20', type: 'new', href: '/utilities/design/before-after-maker', ko: '시술 전후 비교 사진 메이커 — 사진 2장으로 인스타용 비교 이미지, 로고·워터마크·얼굴 가리기', en: 'Before & After Photo Maker — Instagram-ready comparisons with logo, watermark and face blur' },
  { date: '2026-11-20', type: 'update', href: '/utilities/utility/sling-angle-calc', ko: '줄걸이 계산기 — 필요한 슬링 WLL·최대 인양 중량 표시, 3·4줄 꼭지각 안내', en: 'Sling Angle Calculator — minimum sling WLL, max load at the angle, 3/4-leg angle guidance' },
  { date: '2026-11-20', type: 'new', href: '/utilities/utility/sling-angle-calc', ko: '줄걸이(슬링) 각도·하중 계산기 — 줄 1개 장력, WLL 판정, 4줄걸이 2줄 분담', en: 'Sling Angle Calculator — tension per leg, WLL check, conservative 4-leg sharing' },
  { date: '2026-11-19', type: 'fix', href: '/utilities/design/bubble-popart', ko: '버블 팝아트 글씨 — 광택 점 위치 개선, 만들던 디자인 자동 저장', en: 'Bubble Pop Art — better highlight placement, designs are saved automatically' },
  { date: '2026-11-19', type: 'new', href: '/utilities/utility/concrete-calc', ko: '콘크리트·레미콘 물량 계산기 — 여러 부위 합산, 레미콘 차량 대수, 시멘트 포대 수', en: 'Concrete Calculator — multi-part totals, truck loads and bag counts' },
  { date: '2026-11-19', type: 'update', href: '/utilities/design/bubble-popart', ko: '버블 팝아트 글씨 — 프리셋 8종·폰트 6종·투명 배경·3줄 입력·인쇄용 3배 저장', en: 'Bubble Pop Art — 8 presets, 6 fonts, transparent PNG, 3 lines, 3× print export' },
  { date: '2026-11-19', type: 'new', href: '/utilities/finance/alba-pay-calc', ko: '알바 급여·주휴수당 계산기 — 2027 최저시급, 근무표로 연장·야간수당', en: 'Part-time Pay Calculator (Korea) — weekly holiday allowance, 2027 minimum wage' },
  { date: '2026-11-18', type: 'update', href: '/utilities/utility', ko: '전체 도구 — 버튼·입력칸·카드 디자인 통일, 다크 모드 색상 상자 개선', en: 'All tools — unified buttons, inputs and cards; better dark mode panels' },
  { date: '2026-11-18', type: 'update', href: '/utilities/utility', ko: '전체 도구 — 다크 모드 가독성 개선, 제목 디자인 통일', en: 'All tools — readable dark mode and a consistent page header' },
  { date: '2026-11-18', type: 'update', href: '/utilities/performance/core-web-vitals', ko: 'Core Web Vitals 판정기 — 모바일·데스크톱 비교, 공유 링크, 표시 오류 수정', en: 'Core Web Vitals Checker — mobile vs desktop, share links, display fixes' },
  { date: '2026-11-18', type: 'fix', href: '/utilities/utility/decision-master', ko: '결정 도우미 — 돌림판·화살표 당첨 칸, 사다리 결과 오류 수정', en: 'Decision Master — wheel, arrow and ladder results fixed' },
  { date: '2026-11-18', type: 'fix', href: '/utilities/finance/invoice-maker', ko: '견적서 — 원천징수 3.3%를 빼서 실지급액 표시', en: 'Invoice Maker — 3.3% withholding now deducted' },
  { date: '2026-11-18', type: 'fix', href: '/utilities/productivity/meeting-burner', ko: '회의비용 계산기 — 다른 탭을 봐도 시간이 정확히 흐름', en: 'Meeting Cost Timer — accurate in background tabs' },
  { date: '2026-11-18', type: 'fix', href: '/utilities/finance/freelance-rate-calculator', ko: '프리랜서 단가 — 국가 탭마다 금액 따로 기억', en: 'Freelance Rate — each country tab keeps its own amounts' },
  { date: '2026-11-18', type: 'fix', href: '/utilities/design/formation-planner', ko: '포메이션 플래너 — 되돌리기·사파리 녹화 개선', en: 'Formation Planner — undo and Safari recording fixed' },
  { date: '2026-11-17', type: 'fix', href: '/utilities/productivity/excel-mapper', ko: '스마트 엑셀 매퍼 — 영어 화면 문구 추가', en: 'Smart Excel Mapper — full English interface' },
  { date: '2026-11-17', type: 'fix', href: '/utilities/productivity/world-time', ko: '세계 시간 — 화면 오류 수정', en: 'World Time — display glitch fixed' },
  { date: '2026-11-16', type: 'update', href: '/utilities/lifestyle/color-coordinator', ko: 'OOTD 컬러 코디네이터 — 옷 모양 18종·원피스·긴 머리', en: 'Outfit Color Coordinator — 18 garment shapes and dresses' },
  { date: '2026-11-16', type: 'update', href: '/utilities/lifestyle/color-coordinator', ko: 'OOTD 컬러 코디네이터 — 실사 마네킹·퍼스널 컬러·조합 점검', en: 'Outfit Color Coordinator — realistic mannequin and personal color' },
  { date: '2026-11-16', type: 'update', href: '/utilities/utility/wire-size-calc', ko: '전선 굵기 계산기 — 미국 NEC(AWG) 기준 추가', en: 'Wire Size Calculator — US NEC (AWG) mode' },
  { date: '2026-11-16', type: 'update', href: '/utilities/utility/piping-calc', ko: '배관 계산기 — 미국 단위·동관·PVC·마찰 손실', en: 'Piping Calculator — US units, copper, PVC and friction loss' },
  { date: '2026-11-16', type: 'update', href: '/utilities/utility/pyeong-calc', ko: '평수 계산기 — 평·㎡·ft² 환산표', en: 'Pyeong Converter — pyeong, m² and ft² table' },
  { date: '2026-11-16', type: 'update', href: '/utilities/utility/cable-tray-calc', ko: '케이블 트레이 — 현장 꺾기(V-컷) 가이드', en: 'Cable Tray Calculator — field bending guide' },
  { date: '2026-11-16', type: 'update', href: '/utilities/performance/core-web-vitals', ko: 'Core Web Vitals — 결과 해석 가이드', en: 'Core Web Vitals — how to read your results' },
  { date: '2026-10-25', type: 'update', href: '/utilities/design/tile-visualizer', ko: '욕실 타일 시뮬레이터 — 실사 렌더링(원근·반사·질감)', en: 'Bathroom Tile Visualizer — photo-real rendering' },
  { date: '2026-10-25', type: 'update', href: '/utilities/productivity/solar-master', ko: '태양광 계산기 — 발전사업 수익(SMP·REC) 탭', en: 'Solar Calculator — power business revenue tab' },
  { date: '2026-10-25', type: 'fix', href: '/utilities/utility/elbow-offset', ko: '배관 옵셋 계산기 — KS 엘보 규격으로 교체', en: 'Pipe Offset Calculator — KS elbow dimensions' },
  { date: '2026-10-25', type: 'fix', href: '/utilities/utility/piping-calc', ko: '배관 계산기 — 규격표 두께 오류 수정', en: 'Piping Calculator — schedule table corrections' },
  { date: '2026-10-25', type: 'fix', href: '/utilities/utility/interior-material-calc', ko: '타일·도배 계산기 — 지그재그 시공 수량 수정', en: 'Tile & Wallpaper Calculator — staggered layout count fixed' },
  { date: '2026-10-24', type: 'update', href: '/utilities/utility/wordle', ko: '한글 워들 — 자모 6칸 방식으로 개편', en: 'Korean Wordle — six-jamo board' },
  { date: '2026-10-24', type: 'fix', href: '/utilities/document/hwp-pdf-converter', ko: 'HWP 변환기 — 문서 전체 변환(기존 앞부분만)', en: 'HWP Converter — converts the whole document' },
  { date: '2026-10-24', type: 'update', href: '/utilities/finance/vat-calc', ko: '부가세 계산기 — 신고 예상·간이과세자', en: 'VAT Calculator — return estimate and simplified taxpayers' },
  { date: '2026-10-24', type: 'update', href: '/utilities/finance/tax-33-calc', ko: '3.3% 계산기 — 5월 종합소득세 환급 예상', en: '3.3% Tax Calculator — May refund estimate' },
  { date: '2026-10-24', type: 'update', href: '/utilities/lifestyle/ac-capacity-calc', ko: '에어컨 평형 계산기 — 제조사 냉방면적 기준', en: 'AC Size Calculator — manufacturer cooling-area basis' },
  { date: '2026-10-24', type: 'fix', href: '/utilities/utility/pyeong-calc', ko: '평수 계산기 — 평형 환산 오류 수정(84㎡ ≈ 34평형)', en: 'Pyeong Converter — apartment size class fixed' },
  { date: '2026-10-24', type: 'update', href: '/utilities/utility/metal-weight-calc', ko: '금속 중량 계산기 — 단면도 치수 표시', en: 'Metal Weight Calculator — dimensioned cross-sections' },
  { date: '2026-10-23', type: 'update', href: '/utilities/utility/wire-size-calc', ko: '전선 굵기 계산기 — KS C IEC 허용전류표로 개편', en: 'Wire Size Calculator — IEC ampacity tables' },
  { date: '2026-10-23', type: 'update', href: '/utilities/utility/cable-tray-calc', ko: '케이블 트레이 가공 계산기 — 전면 개편', en: 'Cable Tray Calculator — rebuilt' },
  { date: '2026-10-23', type: 'update', href: '/utilities/finance/salary-calc', ko: '연봉 실수령액 — 2026 간이세액표 반영', en: 'Salary Calculator — 2026 Korean tax table' },
];
