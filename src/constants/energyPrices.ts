/**
 * 에너지 단가 — 여러 계산기가 함께 쓰는 한 곳.
 * 단가가 바뀌면 이 파일만 고치고 asOf(기준일)·source(출처)도 같이 바꾼다.
 * 화면에는 기준일이 함께 표시되고, 사용자가 직접 고쳐 넣을 수 있다.
 */

/** [구간 상한 kWh, 값] — 마지막 구간 상한은 Infinity */
export type Tier = [number, number];

export const ELECTRICITY = {
  asOf: '2026-10',
  source: '한전 주택용(저압) 요금표 2023.5.16 시행 단가(2026년 4분기 동결), 기후환경요금 9.0원, 연료비조정요금 +5.0원(2026년 4분기), 전력산업기반기금 2.7%(2025.7~), 부가가치세 10%',
  /** 기타계절 */
  normal: {
    base: [[200, 910], [400, 1600], [Infinity, 7300]] as Tier[],
    energy: [[200, 120.0], [400, 214.6], [Infinity, 307.3]] as Tier[],
  },
  /** 하계(7·8월): 누진 구간 300 / 450 kWh */
  summer: {
    base: [[300, 910], [450, 1600], [Infinity, 7300]] as Tier[],
    energy: [[300, 120.0], [450, 214.6], [Infinity, 307.3]] as Tier[],
  },
  summerMonths: [7, 8],
  /** 하계·동계 1,000kWh 초과분 슈퍼유저 요금 */
  superUser: { over: 1000, rate: 736.2, months: [7, 8, 12, 1, 2] },
  climatePerKWh: 9.0,
  fuelAdjustPerKWh: 5.0,
  vat: 0.10,
  fund: 0.027,
} as const;

export const CITY_GAS = {
  asOf: '2026-10-01',
  region: '서울',
  source: '서울도시가스 주택용(취사·난방) 요금표, 부가세 별도',
  perMJ: 22.5268,
  vat: 0.10,
} as const;

export const KEROSENE = {
  asOf: '2026-12-28',
  source: '오피넷 실내등유 전국 주유소 평균 판매가격(부가세 포함)',
  perLiter: 1537,
  /** 발열량(약) MJ/L */
  mjPerLiter: 36.5,
} as const;

/** 계통한계가격(SMP) 원/kWh — 전력거래소 육지 월평균 (scripts/update-utility-prices.mjs 가 매월 갱신) */
export const SMP = {
  asOf: '2026-11',
  source: '전력거래소 육지 SMP 월평균',
  latest: 134.17,
  /** 최근 12개월 단순 평균 */
  avg12: 117.7,
} as const;

/** 태양광 판매 단가 — 사업용 계산 기본값 */
export const SOLAR_MARKET = {
  asOf: '2026-09',
  /** REC 현물시장 육지 월평균 원/REC (1REC = 1MWh) */
  recPerREC: 71460,
  recSource: '신재생원스톱 REC 현물시장 거래속보 육지 월평균(해줌 집계)',
  /** 2026년 제1차 태양광 고정가격계약 경쟁입찰 평균 낙찰가 원/kWh (SMP+1REC), 상한 147.686 */
  contractAvg: 146.92,
  /** 위 평균 낙찰가의 입찰 회차. 2026년 제2차는 2027-01-15 접수 마감, 결과는 2027년 2월 말 예정(상한 육지 146.915) */
  contractRound: '2026-1',
  contractCeiling: 147.686,
  contractSource: '2026년 제1차 태양광 고정가격계약 경쟁입찰 결과(기후에너지환경부·한국에너지공단)',
} as const;

export const CO2 = {
  /** kg/kWh — 온실가스 배출권거래제 지침의 전력 간접배출계수 */
  gridPerKWh: 0.4567,
  /** kg/MJ — IPCC 기본 배출계수 (천연가스 56.1, 등유 71.9 kg/GJ) */
  gasPerMJ: 0.0561,
  kerosenePerMJ: 0.0719,
  /** 30년생 소나무 1그루 연간 흡수량(산림청 자료로 흔히 인용) kg */
  pineTreePerYear: 6.6,
} as const;
