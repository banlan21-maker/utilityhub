// 하단 SEO 섹션 내용 — page.tsx(서버)에서 SeoSection 으로 그린다
import type { SeoContent } from '@/app/components/SeoSection';

export const SEO: { ko: SeoContent; en: SeoContent } = {
  ko: {
    title: '1RM 계산기란 무엇인가요?',
    description: '1RM(One Repetition Maximum)은 한 번만 들 수 있는 가장 무거운 무게입니다. 직접 재려면 한계 무게를 들어야 해서 부담이 크므로, 보통은 여러 번 든 기록으로 추정합니다. 이 계산기는 든 무게와 반복 횟수를 넣으면 Epley, Brzycki, Lombardi, O’Conner 네 가지 식으로 1RM을 구해 나란히 보여 줍니다. 한 가지 식만 보면 결과가 정확한 값처럼 보이지만, 네 식의 범위를 같이 보면 추정이 얼마나 흔들리는지 알 수 있습니다. 이어서 1RM의 50~100% 무게와 1~12회 반복별 무게를 표로 만들고, 그 무게를 내 바와 원판으로 어떻게 맞추는지까지 이어 줍니다. 원판이 몇 쌍 없는 홈짐이라면 가진 개수만 골라 두세요. 그 원판만으로 만들 수 있는 가장 가까운 무게를 찾습니다. 설정은 이 기기에만 저장되어 다음에 그대로 쓸 수 있습니다.',
    useCases: [
      { icon: '📊', title: '퍼센트로 짜인 프로그램 따라 하기', desc: '"스쿼트 1RM의 75%로 10회"처럼 적힌 프로그램을 할 때, 내 1RM으로 계산한 무게와 실제로 바에 맞출 수 있는 무게를 함께 봅니다.' },
      { icon: '🏋️', title: '헬스장에서 원판 빨리 끼우기', desc: '142.5kg처럼 암산하기 까다로운 무게도 한쪽에 어떤 원판을 몇 장 끼우는지 그림으로 바로 확인합니다. 안쪽부터 끼우는 순서도 보입니다.' },
      { icon: '🏠', title: '원판이 적은 홈짐', desc: '20kg 1쌍, 10kg 1쌍, 5kg 2쌍처럼 가진 원판만 정해 두면 그 안에서 맞출 수 있는 무게를 찾고, 더 무겁게 만들 수 있으면 한 단계 위 무게도 알려 줍니다.' },
      { icon: '🌎', title: 'lb로 된 해외 프로그램', desc: '파운드로 적힌 해외 프로그램이나 lb 원판이 있는 헬스장에서는 단위를 바꾸면 입력한 무게도 같이 환산되고, lb 원판으로 조합을 보여 줍니다.' },
    ],
    steps: [
      { step: '최근 기록 넣기', desc: '최근에 더는 못 들 때까지 든 세트의 무게와 횟수를 넣습니다. 3~10회 기록이 알맞고, 5회 안팎이면 더 믿을 만합니다.' },
      { step: '계산식 범위 보기', desc: '예상 1RM과 네 식의 최소·최대를 봅니다. 처음이라면 낮은 쪽 식을 골라 가볍게 시작하는 편이 안전합니다.' },
      { step: '훈련 무게 고르기', desc: '강도(%)별 표나 반복 횟수별 표에서 오늘 할 무게를 찾습니다. 오른쪽 끝의 무게를 누르면 아래에 원판 조합이 나옵니다.' },
      { step: '바와 원판 맞추기', desc: '바 무게를 고르거나 직접 넣고, 없는 원판이 있으면 "가진 원판만 쓰기"에서 뺍니다. 결과는 스토리 크기 이미지로 저장할 수 있습니다.' },
    ],
    faqs: [
      { q: '어떤 계산식을 골라야 하나요?', a: '하나가 늘 맞지는 않습니다. 남성 220명의 벤치프레스 연구(Mayhew 외, 1995)에서는 10회 이하를 들었을 때 Brzycki 식이 가장 정확했습니다. 이 계산기는 널리 쓰이는 Epley 식으로 시작하고, 누르면 다른 식으로 바뀝니다. 실제 1RM을 재 본 적이 있다면 그 값에 가장 가까운 식을 계속 쓰는 것이 좋습니다.' },
      { q: '왜 15회까지만 넣을 수 있나요?', a: '횟수가 많아질수록 추정이 크게 어긋나기 때문입니다. 100kg을 15회 들었다고 하면 Lombardi 식은 131.1kg, Brzycki 식은 163.6kg으로 30kg 넘게 차이 납니다. 연구에서도 직선형 계산식에는 10회 이하 기록만 쓰라고 권하므로, 더 무거운 무게로 5~10회를 든 기록을 넣는 것이 좋습니다.' },
      { q: '목표 무게가 딱 맞지 않으면 어떻게 하나요?', a: '바벨은 양쪽에 같은 원판을 끼우므로 가장 작은 원판이 1.25kg이면 총 무게는 2.5kg씩만 바뀝니다. 20kg 바라면 142kg은 만들 수 없고, 목표를 넘지 않는 140kg과 한 단계 위인 142.5kg을 함께 보여 줍니다. 1kg이나 0.5kg 원판이 있다면 "가진 원판만 쓰기"에서 켜면 더 촘촘하게 맞춥니다.' },
      { q: '우리 헬스장 원판은 색이 다른데요?', a: '그림은 국제 역도 경기 색(25kg 빨강, 20kg 파랑, 15kg 노랑, 10kg 초록, 5kg 흰색, 2.5kg 빨강)을 따릅니다. 1.25kg 원판은 정해진 색이 없어 회색으로 그렸습니다. 일반 헬스장은 검정 원판만 쓰거나 제조사마다 색이 다르니, 색보다 원판에 적힌 숫자를 보고 끼우세요.' },
      { q: '계산된 1RM을 바로 들어 봐도 되나요?', a: '권하지 않습니다. 계산값은 추정이라 종목, 자세, 그날 몸 상태에 따라 실제와 다릅니다. 한계 무게에 도전할 때는 충분히 준비 운동을 하고 무게를 나눠 올리며, 안전바나 보조자를 두세요. 통증이 있거나 심장·혈압 문제로 치료 중이라면 먼저 의사와 상의하는 것이 좋습니다.' },
    ],
  },
  en: {
    title: 'What is a 1RM calculator?',
    description: 'Your one-rep max (1RM) is the heaviest weight you can lift once with good form. Testing it means lifting at your limit, so most people estimate it from a lighter set. Enter the weight and reps from a hard set and this calculator runs four common formulas side by side: Epley, Brzycki, Lombardi and O’Conner. Seeing the spread matters, because a single number looks more certain than it is. From there you get a chart of 50–100% training weights and the weight you could lift for 1 to 12 reps. Tap any row to see which plates to load. The plate calculator works in pounds or kilograms with a 45 lb, 35 lb or custom bar, and you can limit it to the plates you own, which helps in a home gym. If your exact target is impossible, it shows the closest weight below and, if your plates allow, the next one up. Your settings stay on your device.',
    useCases: [
      { icon: '📊', title: 'Percentage-based programs', desc: 'When a program says “squat 5 reps at 80%”, see both the calculated weight and the weight your bar and plates can really make, without doing arithmetic between sets.' },
      { icon: '🏋️', title: 'Loading the bar quickly', desc: 'Type 275 and see two 45s and a 25 on each side, drawn from the inside out. It saves the classic mistake of counting the bar twice or loading one side short.' },
      { icon: '🏠', title: 'Home gyms with few plates', desc: 'Tell the tool you own one pair of 45s, one pair of 25s and two pairs of 10s, and it finds the closest total you can load with those plates alone, plus the next step up when there is one.' },
      { icon: '🌎', title: 'Switching between lb and kg', desc: 'Traveling, or following a program written in kilograms? Switch units and your numbers convert, while the plates and bars change to the sizes used in that system.' },
    ],
    steps: [
      { step: 'Enter a recent hard set', desc: 'Use a set where you could not have done another rep. Sets of 3 to 10 reps work well, and around 5 reps tends to give the most reliable estimate.' },
      { step: 'Check the range', desc: 'Read the estimated max along with the lowest and highest of the four formulas. If you are unsure, pick the formula on the low side and build up from there.' },
      { step: 'Pick a training weight', desc: 'Use the percentage table or switch to the rep table. The last column shows what your bar can hold, rounded down. Tap it to see the plates below.' },
      { step: 'Load the bar', desc: 'Choose your bar or enter its weight, then remove any plates you do not have. You can save the result as a 9:16 image for a story or your training log.' },
    ],
    faqs: [
      { q: 'Which 1RM formula is most accurate?', a: 'No formula wins for everyone. In a study of 220 men on the bench press (Mayhew et al., 1995), Brzycki was the most accurate for sets of 10 reps or fewer. This tool starts with Epley because it is so widely used, and one tap switches to another. If you have tested a true max before, keep using whichever formula came closest to it.' },
      { q: 'Why does it stop at 15 reps?', a: 'Because the estimates fall apart. If you lift 225 lb for 15 reps, Lombardi says 295 lb and Brzycki says 368.2 lb, a gap of more than 70 lb. Research on the bench press and leg press recommends using no more than 10 reps with linear formulas, so a heavier set of 5 to 10 reps will tell you much more.' },
      { q: 'How do I work out plates for each side?', a: 'Subtract the bar, then halve what is left. For 225 lb on a 45 lb bar: 225 − 45 = 180, and 180 ÷ 2 = 90 lb per side, which is two 45s. This tool does that and picks the combination with the fewest plates. When you limit the plates, it checks every possible combination rather than just filling up with the largest ones first.' },
      { q: 'What if my target cannot be loaded exactly?', a: 'Both sides must match, so with 2.5 lb plates as the smallest, the total moves in 5 lb steps. On a 45 lb bar, 137 lb is not possible; the tool shows 135 lb and offers 140 lb as the next step up. If you own 1.25 lb micro plates, switch them on under “Use only the plates I have” to move in 2.5 lb steps.' },
      { q: 'Should I go and lift my calculated max?', a: 'Not straight away. The number is an estimate and changes with the exercise, your technique and how rested you are. If you do test a max, warm up in several steps and use safety pins or a spotter. If you have pain, or are being treated for a heart or blood pressure condition, talk to your doctor first.' },
    ],
  },
};
