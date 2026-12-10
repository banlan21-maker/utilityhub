// 하단 SEO 섹션 내용 — page.tsx(서버)에서 SeoSection 으로 그린다
// FAQ 숫자는 src/lib/campingPower.ts(효율 0.85)와 campingAppliances.ts 값으로 계산한 것. 값을 바꾸면 여기도 고친다.
import type { SeoContent } from '@/app/components/SeoSection';

export const SEO: { ko: SeoContent; en: SeoContent } = {
  ko: {
    title: '캠핑 전력 계산기란?',
    description:
      '캠핑 전력 계산기는 보조배터리·캠핑용 파워뱅크·12V 캠핑 배터리·전기차(V2L)로 전기장판, 캠핑 냉장고, 랜턴 같은 제품을 몇 시간, 며칠 쓸 수 있는지 계산하는 무료 도구입니다. 배터리 종류를 몰라도 라벨에 적힌 숫자와 글자(mAh·Ah·Wh·kWh)를 그대로 넣으면 되고, 출력(W)을 용량으로 잘못 넣으면 바로 알려 줍니다. 전자제품은 목록에서 고르기만 하면 실제 제품 사양과 시험 자료로 정한 평균값으로 계산합니다. 전기장판은 한국소비자원 8개 제품 시험(최고 온도 8시간 930~1,503Wh)의 평균 시간당 약 137W, 캠핑 냉장고는 Dometic·ICECO 제조사 평균(하루 약 12~15W 평균)을 쓰며, 값마다 근거를 표로 공개합니다. 파워뱅크가 전기를 바꾸며 잃는 양은 Jackery·Anker 안내대로 15%를 빼고, 납산 배터리는 절반만, 전기차는 지금 %와 남길 % 차이만큼만 계산합니다. 전부 같이 켤 때 몇 시간인지와 하루 사용 시간 기준 며칠 가는지를 함께 보여 주고, 어떤 제품이 전기를 가장 많이 쓰는지 막대로 표시합니다.',
    useCases: [
      { icon: '🛏️', title: '겨울 차박·캠핑 전기장판', desc: '1,000Wh 파워뱅크로 전기장판을 밤새(8시간) 켤 수 있는지, 온수매트로 바꾸면 얼마나 줄어드는지 미리 확인합니다. 소비자원 시험 평균 137W 기준이면 1,000Wh로 약 6시간 12분이라 용량을 더 키우거나 전기요(60W)를 쓰는 판단을 할 수 있습니다.' },
      { icon: '🧊', title: '2박 3일 캠핑 냉장고', desc: '컴프레서 냉장고는 돌 때 45W지만 하루 평균은 12~15W라, 500Wh 파워뱅크 하나로 하루 넘게 갑니다. 냉장고·랜턴·휴대폰 충전을 함께 넣어 며칠 버티는지 계산합니다.' },
      { icon: '🚗', title: '전기차 V2L 캠핑', desc: '아이오닉·EV6 같은 전기차로 캠핑할 때 지금 배터리 %와 집에 갈 때 남길 %를 넣으면 실제로 쓸 수 있는 양만 계산합니다. 3.6kW를 넘게 한꺼번에 켜면 경고합니다.' },
      { icon: '🔋', title: '보조배터리 용량 확인', desc: '20,000mAh 보조배터리가 실제로 몇 Wh인지(3.7V 기준 74Wh), USB 선풍기·랜턴을 몇 시간 켤 수 있는지 계산합니다. 라벨의 65W 같은 출력 숫자를 용량으로 착각했을 때도 바로 알려 줍니다.' },
    ],
    steps: [
      { step: '1. 배터리 라벨 숫자 넣기', desc: '제품 뒷면·바닥 스티커에 적힌 숫자를 넣고 뒤에 붙은 글자(mAh·Ah·Wh·kWh)를 고릅니다. 글자를 모르면 "잘 모르겠어요"를 눌러 라벨 예시 그림을 보거나 대략 크기로 고르면 됩니다.' },
      { step: '2. 쓸 전자제품 고르기', desc: '난방·냉장·조명·요리·전자기기 탭에서 제품을 누르면 평균값으로 바로 들어갑니다. 개수와 하루 사용 시간을 바꾸고, 내 제품 라벨의 W·A 숫자를 알면 "내 제품 값 입력하기"에 넣습니다.' },
      { step: '3. 결과 읽기', desc: '전부 같이 켜두면 몇 시간인지, 하루 사용 시간 기준으로 며칠 가는지가 큰 글씨로 나옵니다. 막대에서 어떤 제품이 전기를 가장 많이 쓰는지 보고 시간을 줄일 제품을 고릅니다.' },
      { step: '4. 경고 확인하고 공유', desc: '콘센트가 없는 배터리, 출력이 모자란 경우, 냉장고 시동 전력처럼 실제로 안 켜질 수 있는 상황을 경고로 보여 줍니다. "결과 복사"로 캠핑 단톡방에 바로 붙여 넣을 수 있습니다.' },
    ],
    faqs: [
      { q: '20,000mAh 보조배터리는 몇 Wh인가요?', a: 'Wh = mAh ÷ 1000 × 전압입니다. 셀 전압 3.7V로 적는 제조사(샤오미) 기준 74Wh, 3.6V로 적는 제조사(앤커) 기준 72Wh입니다. 라벨에 Wh가 따로 적혀 있으면 그 숫자가 가장 정확합니다. 100Wh 이하라 항공기 기내 반입도 됩니다(FAA 기준).' },
      { q: '파워뱅크에 크게 적힌 W는 용량인가요?', a: '아니요. 1800W처럼 큰 글씨로 적힌 W는 한 번에 낼 수 있는 힘(출력)입니다. 물통으로 치면 수도꼭지 세기예요. 얼마나 오래 쓰는지는 Wh(물통 크기)로 정해집니다. 출력은 켤 수 있는 제품을 정하므로, 전기포트(약 1,800W)를 쓰려면 출력이 그보다 커야 합니다.' },
      { q: '1,000Wh 파워뱅크로 전기장판 몇 시간 쓸 수 있나요?', a: '2020년 한국소비자원 시험에서 전기장판 8개 제품을 최고 온도로 8시간 켰을 때 930~1,503Wh, 평균 1,097Wh(시간당 약 137W)를 썼습니다. 137W와 변환 효율 85%로 계산하면 약 6시간 12분이고, 가장 적게 쓴 제품(930Wh)은 약 7시간 20분, 가장 많이 쓴 제품(1,503Wh)은 약 4시간 30분입니다. 효율을 75%로 넉넉하게 잡으면 평균 제품이 약 5시간 28분이고, 온도를 낮추면 더 오래 갑니다.' },
      { q: '전기차로 캠핑하면 배터리가 몇 % 줄어드나요?', a: '77.4kWh 전기차로 전기장판(평균 137W)을 8시간 켜면 효율을 넣어 약 1.29kWh, 배터리의 약 1.7%가 줄어듭니다. 캠핑 냉장고를 하루 켜면 약 0.38kWh(0.5%)가 더해집니다. 차량 자체가 쓰는 전기는 차종마다 달라 포함하지 않았습니다. 현대·기아는 V2L이 멈출 %를 20~80% 사이에서 정할 수 있습니다.' },
      { q: '캠핑 냉장고는 하루에 전기를 얼마나 쓰나요?', a: '컴프레서 냉장고는 돌 때 약 45W를 쓰지만 온도가 맞으면 멈춥니다. Dometic CFX3 45는 바깥 32°C에서 시간당 평균 1.03Ah(12V, 약 12.4W), ICECO VL45는 하루 0.347kWh입니다. 계산기는 45W × 30%로 하루 약 324Wh, 변환 효율을 넣으면 배터리에서 약 381Wh가 빠지는 것으로 계산합니다.' },
    ],
  },
  en: {
    title: 'What is the Camping Power Calculator?',
    description:
      'The Camping Power Calculator tells you how long a power bank, portable power station, 12 V deep-cycle battery or an electric car with vehicle-to-load (V2L) will run your camping gear — a 12 V fridge, electric blanket, lantern, laptop or kettle. You do not need to know battery jargon: type the number printed on the label and pick the letters after it (mAh, Ah, Wh or kWh). If you enter a W figure, the tool explains that watts are output, not capacity, and helps you find the right number with example labels. Devices come from a list of typical values drawn from real spec sheets and tests, each with its source shown in the chart below: a compressor fridge averages 12–15 W over a day (Dometic and ICECO figures), an electric blanket draws about 60 W, a US kettle about 1,500 W. The calculator removes 15% for conversion losses as Jackery and Anker recommend, counts only half of a lead-acid battery, and for an EV only the energy between the current charge and the level you want to keep for the drive home. You get two answers — how long everything lasts when it is all on together, and how many days your battery lasts with the hours you set for each device — plus a bar showing which device uses the most, warnings when a device needs more power than the battery can deliver, and a step-by-step breakdown of the math.',
    useCases: [
      { icon: '🧊', title: 'Weekend trip with a 12 V fridge', desc: 'A compressor fridge pulls about 45 W while running but averages 12–15 W, so a 1,000 Wh station runs it for roughly 63 hours. Add lights and phone charging to see how many nights you really get.' },
      { icon: '🛏️', title: 'Cold-night electric blanket', desc: 'Check whether a 60 W electric blanket will last all night on your power station, and how much faster a heater would drain it. A 1,000 Wh unit runs that blanket for about 14 hours.' },
      { icon: '🚗', title: 'Camping off your EV', desc: 'Enter the pack size, current charge and the percentage to keep for the drive home. The tool warns when you plug in more than about 1,900 W, the 120 V V2L limit Hyundai lists.' },
      { icon: '🔋', title: 'Checking a power bank', desc: 'Find out what a 20,000 mAh power bank holds in watt-hours (74 Wh at 3.7 V) and how long it runs a USB fan or lantern — and catch the common mistake of reading the 65 W output as capacity.' },
    ],
    steps: [
      { step: '1. Enter the label number', desc: 'Type the capacity printed on the back or bottom of the battery and tap the unit after it: mAh, Ah, Wh or kWh. Not sure? Tap “Not sure” for example labels, or pick a rough size.' },
      { step: '2. Pick your devices', desc: 'Choose from heating, cooling, lights, cooking and electronics. Each device starts with a typical value; set the quantity and hours per day, and enter the W or A from your own label if you have it.' },
      { step: '3. Read the result', desc: 'You see how long everything lasts running together and how many days the battery lasts with your daily hours. The bar shows which device uses the most so you know what to cut back.' },
      { step: '4. Check warnings and share', desc: 'Warnings flag a device that needs an outlet the battery lacks, total load above the battery’s output, or a fridge start-up surge. Copy the result to send to your group.' },
    ],
    faqs: [
      { q: 'How many Wh is a 20,000 mAh power bank?', a: 'Watt-hours equal mAh ÷ 1000 × voltage. Brands that rate cells at 3.7 V (Xiaomi) list 74 Wh; brands that use 3.6 V (Anker) list 72 Wh. If the label shows a Wh figure, use that. At under 100 Wh it can go in your carry-on bag under FAA rules without airline approval.' },
      { q: 'Is the big W number on a power station its capacity?', a: 'No. A number like 1,800 W is the output — how much power it can deliver at once, like how far a faucet opens. Runtime depends on the Wh capacity, the size of the tank. Output still matters: a 1,500 W kettle only starts if the station can deliver more than 1,500 W.' },
      { q: 'How long will a 1,000 Wh power station run a fridge?', a: 'A 12 V compressor fridge averages 12–15 W over a day (Dometic CFX3 45: 1.03 Ah per hour at 90°F; ICECO VL45: 0.347 kWh per day). Using 45 W × 30% with 85% conversion efficiency, a 1,000 Wh station runs it for about 63 hours, or roughly two and a half days, before anything else is plugged in.' },
      { q: 'How much power can I draw from my EV at a campsite?', a: 'Hyundai lists the Ioniq 5 and 6 V2L at 3.6 kVA on 230 V outlets but 1.9 kVA on 120 V outlets, so in North America plan on about 1,900 W at once. Energy is rarely the limit: an 8-hour night with a 137 W heated pad uses about 1.3 kWh, under 2% of a 77.4 kWh pack.' },
      { q: 'Why does my power station run out sooner than Wh ÷ W?', a: 'Converting battery power to AC loses energy as heat; Jackery and Anker both plan on about 85% usable, and independent tests have measured less — 75% through AC on a Jackery Explorer 240 v2. Cold also cuts capacity — a LiFePO4 test lost about 15% at 14°F and 35% at -4°F. The calculator includes the 85% factor; keep the battery warm in winter.' },
    ],
  },
};
