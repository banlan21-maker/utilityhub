import type { BarShape, Issue } from './model';

export const SHAPE_NAMES: Record<BarShape, [string, string]> = {
  hbeam: ['H빔 (H형강)', 'H-beam'], angle: ['앵글 (ㄱ형강)', 'Angle'], channel: ['찬넬 (ㄷ형강)', 'Channel'], sqtube: ['각파이프', 'Square / rectangular tube'],
  pipe: ['파이프·강관', 'Pipe / round tube'], round: ['환봉 (라운드바)', 'Round bar'], flat: ['평철', 'Flat bar'], square: ['각봉', 'Square bar'],
  hex: ['육각봉', 'Hex bar'], tshape: ['T형강', 'Tee'], custom: ['기타 (이름·중량 직접)', 'By name (W8x31, other)'],
};

const ISSUES: Record<Issue, [string, string]> = {
  spec: ['규격이 비어 있습니다. 규격을 고르거나 치수를 넣어야 중량이 나옵니다. 본수와 배치는 그대로 계산합니다.', 'No section yet. Pick a size or type dimensions to get weights. Bar counts still work.'],
  geometry: ['두께가 바깥 치수보다 큽니다. 치수 칸이 바뀌지 않았는지 확인하세요.', 'Thickness does not fit the outside dimensions. Check that the fields are not swapped.'],
  stock: ['원자재 길이를 하나 이상 고르세요. 직접 적은 길이는 숫자인지 확인하세요.', 'Choose at least one stock length, and check any length you typed.'],
  range: ['주문 길이 범위를 확인하세요. 가장 길게가 가장 짧게보다 크고 간격은 1mm(1/64인치) 이상이어야 합니다.', 'Check the order range: longest must be at least shortest, and the step 1/64 in (1 mm) or more.'],
  rows: ['읽지 못한 부재 줄이 있어 계산에서 뺐습니다. 길이와 수량을 확인하세요.', 'Some part rows could not be read and were left out. Check length and quantity.'],
  owned: ['보유 잔재 칸에 읽지 못한 값이 있어 그 줄은 쓰지 않았습니다. 길이와 개수를 확인하세요.', 'A remnant row could not be read and was not used. Check its length and quantity.'],
  splice: ['이어붙이기의 조각 최소 길이와 틈을 확인하세요. 지금은 이어붙이지 않고 계산합니다.', 'Check the shortest piece and the gap for splicing. Parts are not being spliced for now.'],
  miter: ['사선 부재를 확인하세요. 각도는 0~70°이고, 사선 방향의 단면 치수가 있어야 하며, 짧은 쪽 모서리가 남을 만큼 길어야 합니다.', 'Check the mitered parts. Angles run from 0 to 70°, the section depth is required, and the part must be long enough to leave a short edge.'],
  settings: ['STEP 2 의 톱날 두께·끝단 정리·잔재 길이를 확인하세요.', 'Check kerf, end trim and remnant length in STEP 2.'],
};
export const issueText = (k: Issue, isKo: boolean) => ISSUES[k][isKo ? 0 : 1];
