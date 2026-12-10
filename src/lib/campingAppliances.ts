// 캠핑 전력 계산기 — 전자제품 평균값 (값은 이 파일 한 곳에서만 고친다)
// 원칙: 숫자마다 근거 제품·자료를 source 에 적는다. 근거 없는 가동률은 1(계속 켜짐)로 두어
// 결과가 짧게 나오는 쪽(안전한 쪽)으로 틀리게 한다. 조사 2026-12-10, 기획/camping-power-calc-제작계획.md

export type Port = 'ac' | 'dc' | 'usb'; // ac = 220V/120V 콘센트, dc = 12V 시거잭, usb = USB
export type ApplianceCategory = 'heating' | 'cooling' | 'lighting' | 'cooking' | 'electronics' | 'etc';

export interface Source { label: string; url: string }

export interface AppliancePreset {
  id: string;
  category: ApplianceCategory;
  icon: string;
  ko: string;
  en: string;
  /** 한국 제품 기준 W (평균형은 평균 소비전력) */
  w: number;
  /** 미국 120V 제품이 다를 때만 */
  wEn?: number;
  /** 켜져 있는 시간 비율 0~1 */
  duty: number;
  /** 가동률에 근거가 있는지 (없으면 1 로 두고 화면에 알림) */
  dutySourced: boolean;
  /** w 가 정격이 아니라 측정 평균인지 */
  measuredAvg?: boolean;
  hours: number;
  port: Port;
  /** 켜질 때 순간 전력 배수 — 근거 있는 것만 1 보다 크게 */
  surge: number;
  rangeKo: string;
  rangeEn: string;
  source: Source[];
}

export const CATEGORIES: { id: ApplianceCategory; ko: string; en: string }[] = [
  { id: 'heating', ko: '난방', en: 'Heating' },
  { id: 'cooling', ko: '냉장·바람', en: 'Cooling' },
  { id: 'lighting', ko: '조명', en: 'Lights' },
  { id: 'cooking', ko: '요리', en: 'Cooking' },
  { id: 'electronics', ko: '전자기기', en: 'Electronics' },
  { id: 'etc', ko: '기타', en: 'Other' },
];

export const APPLIANCES: AppliancePreset[] = [
  // ── 난방 ──
  {
    id: 'electric-mat', category: 'heating', icon: '🛏️', ko: '전기장판', en: 'Electric heating pad',
    w: 137, duty: 1, dutySourced: true, measuredAvg: true, hours: 8, port: 'ac', surge: 1,
    rangeKo: '한국소비자원 8개 제품 시험(2020): 최고 온도로 8시간 930~1,503Wh, 평균 1,097Wh = 시간당 약 137W. 온도를 낮추면 덜 씀',
    rangeEn: 'Korea Consumer Agency test of 8 pads (2020): 930–1,503 Wh over 8 h on the highest setting, average 1,097 Wh ≈ 137 W. Less on lower settings',
    source: [
      { label: '한국소비자원 전기장판 8개 제품 비교 시험 (최고온도 8시간 소비전력량 표)', url: 'https://www.kca.go.kr/webzine/board/view?menuId=MENU00307&linkId=275&div=kca_2102' },
      { label: '소비자24 비교공감 — 전기장판, 온도균일성·소비전력량에서 차이', url: 'https://www.consumer.go.kr/user/ftc/consumer/cnsmrBBS/80/selectInfoCmprDetail.do?infoId=A1078376' },
    ],
  },
  {
    id: 'water-mat', category: 'heating', icon: '♨️', ko: '온수매트', en: 'Hot-water mattress pad',
    w: 350, duty: 1, dutySourced: false, hours: 8, port: 'ac', surge: 1,
    rangeKo: '킹 크기 정격 약 350W. 온도에 따라 실제로는 덜 쓰지만 근거 있는 비율이 없어 최대로 계산',
    rangeEn: 'About 350 W rated (king). Real use is lower once warm, but no published ratio, so the maximum is used',
    source: [{ label: '나비엔메이트 EMF500 350W', url: 'https://prod.danawa.com/info/?pcode=91351724' }],
  },
  {
    id: 'electric-blanket', category: 'heating', icon: '🧣', ko: '전기요·전기담요', en: 'Electric blanket',
    w: 60, duty: 1, dutySourced: false, hours: 8, port: 'ac', surge: 1,
    rangeKo: '정격 약 60W', rangeEn: 'About 60 W rated',
    source: [{ label: 'Beurer 전기요 60W', url: 'https://www.costco.co.kr/p/687701' }],
  },
  {
    id: 'heater', category: 'heating', icon: '🔥', ko: '소형 전기히터', en: 'Small electric heater',
    w: 800, duty: 1, dutySourced: false, hours: 2, port: 'ac', surge: 1,
    rangeKo: '소형 800W, 일반 히터는 1,000W 이상', rangeEn: 'Small 800 W; full-size heaters 1,000 W and up',
    source: [{ label: '신일 SEH-NA200B 800W', url: 'https://prod.danawa.com/info/?pcode=12539732' }],
  },
  {
    id: 'heated-vest', category: 'heating', icon: '🦺', ko: 'USB 열선 조끼', en: 'USB heated vest',
    w: 10, duty: 1, dutySourced: false, hours: 4, port: 'usb', surge: 1,
    rangeKo: '5V 2A 보조배터리 기준 최대 약 10W', rangeEn: 'Up to about 10 W on a 5 V 2 A power bank',
    source: [{ label: '판매처 표기 5V/2A', url: 'https://www.newegg.com/p/39G-01HV-001H1' }],
  },
  // ── 냉장·바람 ──
  {
    id: 'compressor-fridge', category: 'cooling', icon: '🧊', ko: '캠핑 냉장고(컴프레서)', en: 'Compressor fridge (12V)',
    w: 45, duty: 0.3, dutySourced: true, hours: 24, port: 'dc', surge: 3,
    rangeKo: '돌 때 약 45W, 하루 평균 12~15W(바깥 32°C, 안 4°C 기준 제조사 값)',
    rangeEn: 'About 45 W while running, 12–15 W averaged over a day (maker figures at 90°F outside, 39°F inside)',
    source: [
      { label: 'Dometic CFX3 45: 평균 1.03Ah/h @12V', url: 'https://www.dometic.com/en/product/dometic-cfx3-45-9620009573' },
      { label: 'ICECO VL45: 0.347kWh/24h', url: 'https://icecofreezer.com/products/iceco-vl45-portable-refrigerator-freezer' },
      { label: 'Generac: 냉장고 시동 2,200W / 운전 700W', url: 'https://support.generac.com/articles/Knowledge/What-Does-Surge-Starting-Wattage-Mean' },
    ],
  },
  {
    id: 'thermo-cooler', category: 'cooling', icon: '🧃', ko: '전기 아이스박스(열전식)', en: 'Thermoelectric cooler',
    w: 60, duty: 1, dutySourced: false, hours: 12, port: 'dc', surge: 1,
    rangeKo: '12V 5A = 60W, 계속 돌아가는 방식', rangeEn: '12 V 5 A = 60 W, runs continuously',
    source: [{ label: 'Coleman PowerChill 40qt 12V 5A', url: 'https://ramseyoutdoor.com/products/40qt-powerchill-thermoelectric-cooler' }],
  },
  {
    id: 'circulator', category: 'cooling', icon: '🌀', ko: '서큘레이터·선풍기', en: 'Circulator / fan',
    w: 40, duty: 1, dutySourced: false, hours: 6, port: 'ac', surge: 1,
    rangeKo: 'DC 모터 2~40W, AC 모터 약 48W', rangeEn: 'DC motor 2–40 W, AC motor about 48 W',
    source: [{ label: 'Vornado 533DC 2~40W', url: 'https://vornado.com/products/533dc-energy-smart-small-air-circulator' }],
  },
  {
    id: 'usb-fan', category: 'cooling', icon: '🪭', ko: 'USB 미니 선풍기', en: 'USB mini fan',
    w: 5, duty: 1, dutySourced: false, hours: 6, port: 'usb', surge: 1,
    rangeKo: '최대 4~5W, 약하게 틀면 1~3W', rangeEn: '4–5 W on high, 1–3 W on low',
    source: [{ label: 'Jisulife 4~5W 표기', url: 'https://www.walmart.ca/en/ip/JISULIFE-Turbo-Fan-Sized-Portable-Fan-16H-Runtime-4000mAh-USB-Rechargeable-Fan-with-5-Wind-Modes-for-All-Occasions/6CTV8GRVB542' }],
  },
  // ── 조명 ──
  {
    id: 'lantern', category: 'lighting', icon: '🏮', ko: 'LED 랜턴', en: 'LED lantern',
    w: 8, duty: 1, dutySourced: false, hours: 5, port: 'usb', surge: 1,
    rangeKo: '최대 밝기 약 8W, 어둡게 하면 훨씬 적게', rangeEn: 'About 8 W at full brightness, far less when dimmed',
    source: [{ label: 'Goal Zero Lighthouse 600: 5,200mAh로 최대 밝기 2.5시간', url: 'https://www.bhphotovideo.com/c/product/1584849-REG/goal_zero_32010_lighthouse_600_lantern.html' }],
  },
  {
    id: 'string-lights', category: 'lighting', icon: '✨', ko: 'LED 줄조명', en: 'LED string lights',
    w: 5, duty: 1, dutySourced: false, hours: 5, port: 'usb', surge: 1,
    rangeKo: '2~5W', rangeEn: '2–5 W',
    source: [{ label: 'Goal Zero Light-A-Life 350 최대 4.5W', url: 'https://goalzero.com/products/light-a-life-350-led-light/' }],
  },
  // ── 요리 ──
  {
    id: 'kettle', category: 'cooking', icon: '🫖', ko: '전기포트', en: 'Electric kettle',
    w: 1800, wEn: 1500, duty: 1, dutySourced: false, hours: 0.2, port: 'ac', surge: 1,
    rangeKo: '국내 제품 1,750~1,850W', rangeEn: 'US 120 V kettles about 1,500 W',
    source: [
      { label: '쿠쿠 CK-C170TW 1,850W', url: 'https://www.e-himart.co.kr/app/goods/goodsDetail?goodsNo=0018466959' },
      { label: 'Cuisinart CPK-17 1,500W', url: 'https://www.kohls.com/product/prd-903282/cuisinart-perfectemp-cordless-electric-kettle.jsp' },
    ],
  },
  {
    id: 'induction', category: 'cooking', icon: '🍳', ko: '1구 인덕션', en: 'Single induction cooktop',
    w: 1800, duty: 1, dutySourced: false, hours: 0.5, port: 'ac', surge: 1,
    rangeKo: '1,500~1,800W, 약불이면 덜 씀', rangeEn: '1,500–1,800 W, less on low heat',
    source: [{ label: 'Duxtop 1,800W', url: 'https://www.outdoorgearlab.com/reviews/camping-and-hiking/camping-stove/duxtop-1800w-portable-induction-cooktop' }],
  },
  {
    id: 'grill', category: 'cooking', icon: '🥩', ko: '전기그릴', en: 'Electric grill',
    w: 1500, duty: 1, dutySourced: false, hours: 0.5, port: 'ac', surge: 1,
    rangeKo: '1,500~1,830W', rangeEn: '1,500–1,830 W',
    source: [{ label: '테팔 CB65E8KR 1,500W', url: 'https://www.ssg.com/item/itemView.ssg?itemId=1000037426439' }],
  },
  {
    id: 'rice-cooker', category: 'cooking', icon: '🍚', ko: '소형 전기밥솥', en: 'Small rice cooker',
    w: 360, duty: 1, dutySourced: false, hours: 0.5, port: 'ac', surge: 1,
    rangeKo: '3인용 약 360W, IH 대형은 1,000W 이상', rangeEn: '3-cup about 360 W; large IH models 1,000 W+',
    source: [{ label: '쿠쿠 CR-0322P 3인용 소비전력 360W (다나와 사양)', url: 'https://prod.danawa.com/info/?pcode=1635' }],
  },
  {
    id: 'coffee', category: 'cooking', icon: '☕', ko: '캡슐 커피머신', en: 'Capsule coffee machine',
    w: 1260, duty: 1, dutySourced: false, hours: 0.1, port: 'ac', surge: 1,
    rangeKo: '1,200~1,310W', rangeEn: '1,200–1,310 W',
    source: [{ label: 'Nespresso Essenza Mini', url: 'https://www.nespresso.com/gr/en/order/machines/original/essenza-mini-white' }],
  },
  {
    id: 'microwave', category: 'cooking', icon: '📦', ko: '전자레인지', en: 'Microwave',
    w: 1100, duty: 1, dutySourced: false, hours: 0.1, port: 'ac', surge: 1,
    rangeKo: '조리 출력(700W)이 아니라 소비전력 약 1,100W로 계산', rangeEn: 'Uses input power (about 1,100 W), not the 700 W cooking power',
    source: [{ label: '삼성 MS23C3513AW 소비전력 1,100W', url: 'https://prod.danawa.com/info/?pcode=25643555' }],
  },
  // ── 전자기기 ──
  {
    id: 'phone', category: 'electronics', icon: '📱', ko: '스마트폰 충전', en: 'Phone charging',
    w: 20, duty: 1, dutySourced: false, hours: 1.5, port: 'usb', surge: 1,
    rangeKo: '고속 충전 최대 약 20W', rangeEn: 'Up to about 20 W fast charging',
    source: [{ label: 'Apple 20W 어댑터', url: 'https://support.apple.com/102574' }],
  },
  {
    id: 'tablet', category: 'electronics', icon: '📲', ko: '태블릿 충전', en: 'Tablet charging',
    w: 20, duty: 1, dutySourced: false, hours: 2, port: 'usb', surge: 1,
    rangeKo: '약 20W', rangeEn: 'About 20 W',
    source: [{ label: 'Apple 20W USB-C 어댑터', url: 'https://apple.com/au/shop/product/MWVT3X/A/20w-usb-c-power-adapter' }],
  },
  {
    id: 'laptop', category: 'electronics', icon: '💻', ko: '노트북', en: 'Laptop',
    w: 60, duty: 1, dutySourced: false, hours: 3, port: 'ac', surge: 1,
    rangeKo: '30~70W (충전기에 적힌 W)', rangeEn: '30–70 W (see the charger)',
    source: [{ label: 'MacBook Air 30~70W 어댑터', url: 'https://support.apple.com/guide/macbook-air/apd3a37305b7/mac' }],
  },
  {
    id: 'speaker', category: 'electronics', icon: '🔊', ko: '블루투스 스피커 충전', en: 'Bluetooth speaker charging',
    w: 15, duty: 1, dutySourced: false, hours: 2, port: 'usb', surge: 1,
    rangeKo: '5V 3A 충전 약 15W', rangeEn: 'About 15 W (5 V 3 A)',
    source: [{ label: 'JBL Flip 6 5V/3A', url: 'https://support.jbl.com/ca/en/speakers/speakers-portable/FLIP-6-.html' }],
  },
  {
    id: 'projector', category: 'electronics', icon: '📽️', ko: '캠핑용 빔프로젝터', en: 'Portable projector',
    w: 90, duty: 1, dutySourced: false, hours: 2, port: 'ac', surge: 1,
    rangeKo: '휴대용 약 90W', rangeEn: 'About 90 W for portable models',
    source: [{ label: 'XGIMI Halo+ 90W', url: 'https://www.projectorcentral.com/xgimi-halo+.htm' }],
  },
  {
    id: 'tv', category: 'electronics', icon: '📺', ko: '소형 TV·모니터(24인치)', en: 'Small TV / monitor (24″)',
    w: 18, duty: 1, dutySourced: false, hours: 2, port: 'ac', surge: 1,
    rangeKo: '24인치 약 18W', rangeEn: 'About 18 W at 24″',
    source: [{ label: 'LG 24TQ510S 켜짐 17.7W (EU 에너지 라벨)', url: 'https://eprel.ec.europa.eu/fiches/electronicdisplays/Fiche_1165060_EN.pdf' }],
  },
  {
    id: 'drone', category: 'electronics', icon: '🚁', ko: '카메라·드론 배터리 충전', en: 'Camera / drone charging',
    w: 30, duty: 1, dutySourced: false, hours: 1, port: 'ac', surge: 1,
    rangeKo: '충전기 약 30W', rangeEn: 'About 30 W charger',
    source: [{ label: 'DJI 충전 허브 권장 30W', url: 'https://store.dji.com/ch/product/dji-mini-3-pro-two-way-charging-hub?vid=114201' }],
  },
  // ── 기타 ──
  {
    id: 'hair-dryer', category: 'etc', icon: '💨', ko: '헤어드라이어', en: 'Hair dryer',
    w: 1200, duty: 1, dutySourced: false, hours: 0.15, port: 'ac', surge: 1,
    rangeKo: '여행용 1,200W, 일반 1,500W', rangeEn: 'Travel 1,200 W, full-size 1,500 W+',
    source: [{ label: 'Panasonic 여행용 1,200W', url: 'https://panasonic.jp/tourist/en/hair/EH-NA0K/spec.html' }],
  },
  {
    id: 'humidifier', category: 'etc', icon: '💧', ko: '가습기(초음파)', en: 'Ultrasonic humidifier',
    w: 26, duty: 1, dutySourced: false, hours: 8, port: 'ac', surge: 1,
    rangeKo: '약 26W', rangeEn: 'About 26 W',
    source: [{ label: 'Levoit Classic 300S 매뉴얼 26W', url: 'https://levoit.com/cdn/shop/files/Classic-300S-series-manual-US-20210713.pdf' }],
  },
  {
    id: 'air-pump', category: 'etc', icon: '🎈', ko: '전동 에어펌프', en: 'Electric air pump',
    w: 114, duty: 1, dutySourced: false, hours: 0.1, port: 'ac', surge: 1,
    rangeKo: '약 114W', rangeEn: 'About 114 W',
    source: [{ label: 'Intex Quick-Fill AC 0.95A 114W', url: 'https://www.walmart.com/ip/Intex-Quick-Fill-AC-Electric-Air-Pump-120v-4-9-x-5-6-x-5-6-Black-0-95A-114W-0-46PSI-23-0-CFM/812363444' }],
  },
  {
    id: 'vacuum-charge', category: 'etc', icon: '🧹', ko: '무선청소기 충전', en: 'Cordless vacuum charging',
    w: 20, duty: 1, dutySourced: false, hours: 3, port: 'ac', surge: 1,
    rangeKo: '충전기 약 20W', rangeEn: 'About 20 W charger',
    source: [{ label: 'Dyson V8 충전기 26.1V × 0.78A', url: 'https://vxb.com/products/replacement-charger-for-cordless-vacuum-v6-v7-v8-c' }],
  },
];

export const applianceW = (a: AppliancePreset, ko: boolean) => (!ko && a.wEn ? a.wEn : a.w);
