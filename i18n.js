/* English and Korean. The game is written in English; with Korean active, a
   DOM observer translates every text node, title and aria-label as it appears.
   Game logic, saves and tests never see translated text.

   Keys are English phrases. "{name}" captures part of a phrase: n, n1, n2...
   capture numbers, k a single key letter, cost/names/inputs/cheap/dear a
   list, anything else a single phrase (no commas) that must itself translate (a resource, kingdom, building...). In Korean templates
   "{name|이}" appends the right particle (이/가, 을/를, 은/는, 과/와, 으로/로). */
const I18n = (() => {
  const storageKey = "islandkingdoms.lang";
  const languages = { en: "English", ko: "한국어" };
  const ko = {
    "FREE PLAY":"자유 플레이",
    "Build a lighthouse to win.":"등대를 세우면 클리어!",
    "Complete three trading voyages.":"무역 항해를 3회 완료하세요.",
    "Build a lighthouse on the coast.":"해안에 등대를 세우세요.",
    "Finish three voyages and build a lighthouse to win. All other goals are optional. Your island saves automatically.":"항해 3회를 마치고 등대를 세우면 클리어입니다. 나머지 목표는 자유롭게 도전하세요. 게임은 자동으로 저장됩니다.",
    "Strategy & goals":"전략과 목표",
    "Island complete!":"클리어 완료!",
    "Your lighthouse is shining. Keep playing to explore, trade or build an empire.":"등대에 불이 켜졌습니다. 이제 자유롭게 탐험하고 무역하며 제국을 건설해 보세요.",
    "Optional goals":"선택 목표",
    "1/3 · Harbor":"1/3 · 항구 건설",
    "3/3 · Lighthouse":"3/3 · 등대 건설",
    "Keep building or explore the outer islands.":"계속 건설하거나 주변 섬을 탐험하세요.",
    "Royal Guard":"왕실 근위대",
    "Trade pact":"무역 협정",
    "Free a quarry tile for a mine or buy ore at the market.":"채석장을 철거하고 광산을 짓거나 시장에서 광석을 구입하세요.",
    "Crisis response":"위기 대응",
    "Naval battle": "해전",
    "Strategy & victories": "전략과 승리 조건",
    "🎁 Merchant gift": "🎁 상인단의 선물",
    "Job priorities": "작업 우선순위",
    "Kingdom strategy": "왕국 전략",
    "Queue": "예약",
    "New game options": "새 게임 설정",
    "Conquer one kingdom, sign three pacts or finish ten contracts.": "왕국 하나 정복, 협정 세 건 체결, 계약 열 건 완료 중 하나를 달성하세요.",
    "Maritime power": "해양 패권 확보",

    // Brand and language names stay as they are.
    "Island Kingdoms": "Island Kingdoms",
    English: "English",

    // Resources
    Timber: "목재",
    timber: "목재",
    wood: "목재",
    Stone: "돌",
    Food: "식량",
    Gold: "금",
    Villagers: "주민",
    Ore: "광석",
    Bronze: "청동",
    Iron: "철",
    Steel: "강철",
    Gunpowder: "화약",
    happiness: "행복도",
    housing: "주거",
    output: "생산량",
    relations: "관계도",
    villagers: "주민",
    voyages: "항해",
    colonies: "개척지",
    allies: "동맹",
    reign: "치세",
    "{n} {thing}": "{thing} {n}",
    "{n} {thing}/min": "분당 {thing} {n}",
    "{a} and {b}": "{a|과} {b}",

    // Buildings
    Farm: "농장",
    Woodcutter: "벌목소",
    Lumber: "벌목소",
    Quarry: "채석장",
    Cottage: "오두막",
    Mine: "광산",
    Foundry: "주조소",
    Bloomery: "제철로",
    School: "학교",
    Temple: "신전",
    Watchtower: "망루",
    Tower: "망루",
    Barracks: "병영",
    Market: "시장",
    Harbor: "항구",
    Lighthouse: "등대",
    Castle: "성",
    Trade: "무역",
    Farms: "농장",
    Woodcutters: "벌목소",
    Quarries: "채석장",
    Markets: "시장",
    Mines: "광산",
    Foundries: "주조소",
    Bloomeries: "제철로",
    "Grows food. Nearby homes improve the harvest.": "식량을 기릅니다. 근처에 집이 있으면 수확이 늘어납니다.",
    "Harvests forest timber. Markets improve production.": "숲에서 목재를 벱니다. 시장이 있으면 생산이 늘어납니다.",
    "Cuts rock into stone. Markets improve production.": "바위를 깎아 돌을 얻습니다. 시장이 있으면 생산이 늘어납니다.",
    "Makes room for four villagers. Villagers pay taxes.": "주민 4명이 살 수 있습니다. 주민은 세금을 냅니다.",
    "Digs ore from rocky hills. Shares rock tiles with quarries.": "바위 언덕에서 광석을 캡니다. 채석장과 바위 칸을 나눠 씁니다.",
    "Smelts 2 ore and 1 timber into 1 bronze.": "광석 2와 목재 1을 녹여 청동 1을 만듭니다.",
    "Burns timber into charcoal to forge 2 ore into 1 iron.": "목재를 숯으로 태워 광석 2로 철 1을 만듭니다.",
    "Faith lifts happiness by 5 per level (up to 25).": "신앙이 행복도를 레벨당 5 올립니다(최대 25).",
    "Houses and drills six soldiers (+3 per level).": "병사 6명이 지내며 훈련합니다(레벨당 +3).",
    "Earns gold and improves neighboring workshops.": "금을 벌고 이웃 작업장의 생산을 늘립니다.",
    "Launches trading voyages from the coast.": "해안에서 무역선을 띄웁니다.",
    "Unites the island after three successful voyages.": "무역 항해를 3번 성공하면 섬을 하나로 묶습니다.",

    // Research and voyages
    "Bronze Working": "청동 가공",
    Navigation: "항해술",
    Ironworking: "제철술",
    "Beacon Engineering": "등대 공학",
    "Begins the Bronze Age: +30% wood and stone. Unlocks mines, foundries, markets and upgrades.":
      "청동기 시대 시작: 목재·돌 +30%. 광산, 주조소, 시장, 업그레이드가 열립니다.",
    "Unlocks harbors, trading voyages and level 3 upgrades.": "항구, 무역 항해, 레벨 3 업그레이드가 열립니다.",
    "Begins the Iron Age: iron ploughs (+25% food), +20% ore. Unlocks bloomeries.":
      "철기 시대 시작: 철 쟁기(식량 +25%), 광석 +20%. 제철로가 열립니다.",
    "Learned from your sailors after three voyages. Unlocks the lighthouse.":
      "세 번의 항해 끝에 선원들에게서 배웁니다. 등대가 열립니다.",
    "Coastal Exchange": "연안 교역",
    "Trade provisions for timber, stone and gold.": "식량을 목재, 돌, 금과 바꿉니다.",
    "Spice Islands": "향신료 제도",
    "A longer voyage with a generous gold return.": "더 긴 항해지만 금을 넉넉히 가져옵니다.",
    "Royal Fleet": "왕실 함대",
    "Supply distant kingdoms for a rich reward.": "먼 왕국에 물자를 대고 큰 보상을 받습니다.",
    Irrigation: "관개",
    Masonry: "석공술",
    "Merchant guilds": "상인 길드",
    Reforestation: "조림",
    "Royal charter": "왕실 특허장",
    "Each farm adds 2.4 food per minute.": "농장마다 분당 식량 2.4를 더합니다.",
    "Each quarry adds 3 stone per minute.": "채석장마다 분당 돌 3을 더합니다.",
    "Each colony earns 5 extra gold per minute.": "개척지마다 분당 금 5를 더 벌어들입니다.",
    "Each woodcutter adds 4.8 timber per minute.": "벌목소마다 분당 목재 4.8을 더합니다.",
    "Trade partners each provide 6 food and 6 gold per minute.": "무역 상대국마다 분당 식량 6과 금 6을 보내 줍니다.",
    "Requires {thing}": "{thing} 필요",
    "Requires {thing}.": "{thing|이} 필요합니다.",
    "Requires 3 voyages": "항해 3회 필요",
    "Requires a coastal meadow.": "해안가 풀밭이 필요합니다.",
    grass: "풀밭",
    forest: "숲",
    rock: "바위",
    "Gather more resources first.": "먼저 자원을 더 모으세요.",
    "Trading voyages": "무역 항해",
    "{route} at sea": "{route} 항해 중",
    "returns in {n}s": "{n}초 뒤 귀환",
    "Choose a cargo to send.": "보낼 화물을 고르세요.",
    "Voyages so far: {n}": "지금까지 항해 {n}회",
    "Build a harbor first": "먼저 항구를 지으세요",
    "Build a harbor first.": "먼저 항구를 지으세요.",
    "Returns {cost} in {n}s.": "{n}초 뒤 {cost|을} 가져옵니다.",
    "New: Mine, Foundry (ore → bronze), School, Temple, Barracks, Tower":
      "새로 열림: 광산, 주조소(광석 → 청동), 학교, 신전, 병영, 망루",
    "New: Bloomery (ore → iron), Swordsmen": "새로 열림: 제철로(광석 → 철), 검병",
    "Ship dispatched": "배가 출항했습니다",
    "Your ship returned with cargo!": "배가 화물을 싣고 돌아왔습니다!",

    // Castle ranks and ages
    Village: "마을",
    Town: "읍",
    City: "도시",
    Capital: "수도",
    Kingdom: "왕국",
    Empire: "제국",
    "Stone Age": "석기 시대",
    "Bronze Age": "청동기 시대",
    "Iron Age": "철기 시대",
    "Day {n}": "{n}일째",
    "Castle · {rank}": "성 · {rank}",
    "Rank {n1} of {n2}. Grow your castle to claim new coastline and strengthen the whole kingdom.":
      "{n2}단계 중 {n1}단계. 성을 키우면 새 해안을 얻고 왕국 전체가 강해집니다.",
    "Buildings up to": "건물 최대 레벨",
    "Lv {n}": "Lv {n}",
    "Kingdom output": "왕국 생산량",
    "Castle housing": "성 주거",
    "{n} villagers": "주민 {n}명",
    "School discount": "학교 할인",
    "Achievement discount": "업적 할인",
    "Next: {rank}": "다음 등급: {rank}",
    "Lighthouse lit": "등대 점화",
    "{n1} villagers ({n2} now)": "주민 {n1}명 (현재 {n2}명)",
    "Rewards: new coastline to build on": "보상: 건물을 지을 새 해안",
    "buildings up to Lv {n}": "건물 최대 Lv {n}",
    "Upgrade to {rank}": "{rank|로} 승급",
    "Your castle can grow into a {rank}! Tap the castle.": "성을 {rank|로} 키울 수 있습니다! 성을 누르세요.",
    "Your castle is now a {rank}! New land rises from the sea.": "성이 이제 {rank}입니다! 바다에서 새 땅이 솟아오릅니다.",
    "Your castle rules an empire. Long may it reign.": "성이 제국을 다스립니다. 길이 번영하기를.",
    "Your castle already rules an empire.": "성은 이미 제국을 다스립니다.",
    "Light the lighthouse first.": "먼저 등대를 밝히세요.",
    "Need {n} villagers.": "주민 {n}명이 필요합니다.",

    // Static page and header
    "Save unavailable": "저장할 수 없음",
    "Island map": "섬 지도",
    "Settings and help": "설정 및 도움말",
    "ROYAL DECREE": "왕실 칙령",
    Council: "의회",
    "Council · {n}%": "의회 · {n}%",
    Pause: "일시정지",
    Resume: "계속",
    "Game speed": "게임 속도",
    "Rotate view": "시점 회전",
    "Center island": "섬을 가운데로",
    "Zoom in": "확대",
    "Zoom out": "축소",
    Close: "닫기",
    "Grow a tiny island into a seafaring realm.": "작은 섬을 바다를 누비는 왕국으로 키우세요.",
    Build: "건설",
    "farms, woodcutters and quarries beside your castle": "— 성 옆에 농장, 벌목소, 채석장",
    "navigation, raise a harbor and send trading voyages": "— 항해술을 익히고 항구에서 무역선 보내기",
    "Light the beacon": "등대 점화",
    "and unite the archipelago": "— 그리고 군도 통일",
    Play: "시작",
    Continue: "이어하기",
    "Your island saves automatically.": "섬은 자동으로 저장됩니다.",
    "of {n}": "/ {n}",
    "{n}/m": "{n}/분",
    "{n}/min": "{n}/분",
    "{n}s": "{n}초",
    "{thing} ({k})": "{thing} ({k})",
    RAID: "습격",
    drought: "가뭄",
    storm: "폭풍",
    famine: "기근",
    Prepare: "대비",
    Basics: "기초",
    Industry: "산업",
    Civic: "문명",
    Military: "군사",

    // Dock
    "Complete three trading voyages first ({n}/3).": "먼저 무역 항해를 3번 완료하세요 ({n}/3).",
    "Your island already has a harbor.": "섬에 이미 항구가 있습니다.",
    "Every rocky ridge is in use. Tap a quarry and demolish it to make room.":
      "바위 능선이 모두 쓰이고 있습니다. 채석장을 눌러 철거하면 자리가 생깁니다.",
    "a forest tile": "숲 칸",
    "a rock tile": "바위 칸",
    "a grass tile on the shore": "해안가 풀밭 칸",
    "a grass tile": "풀밭 칸",
    "No free spot: it needs {where} next to your buildings. Build outward that way first.":
      "빈자리가 없습니다: 건물 옆의 {where|이} 필요합니다. 먼저 그쪽으로 건물을 넓혀 가세요.",
    "Tap a glowing tile ({where} next to your buildings).": "빛나는 칸을 누르세요 (건물 옆의 {where}).",

    // Sim errors
    "Need more {thing}.": "{thing|이} 부족합니다.",
    "This building cannot be upgraded.": "이 건물은 업그레이드할 수 없습니다.",
    "Your kingdom is complete.": "왕국이 완성되었습니다.",
    "Already at the highest level.": "이미 최고 레벨입니다.",
    "Upgrade your castle to {rank} for level {n}.": "성을 {rank|로} 승급하면 Lv {n}까지 올릴 수 있습니다.",
    "Choose a building.": "건물을 고르세요.",
    "Choose a land tile.": "땅 칸을 고르세요.",
    "This tile is occupied.": "이미 건물이 있는 칸입니다.",
    "The beacon is already lit.": "등대에 이미 불이 켜져 있습니다.",
    "Complete three trading voyages first.": "먼저 무역 항해를 3번 완료하세요.",
    "Build beside an existing building.": "기존 건물 옆에 지으세요.",
    "Choose a building to remove.": "철거할 건물을 고르세요.",
    "The castle cannot be removed.": "성은 철거할 수 없습니다.",
    "Wait for the voyage to return.": "항해가 끝날 때까지 기다리세요.",
    "Choose a trade route.": "무역로를 고르세요.",
    "A voyage is already at sea.": "이미 항해 중인 배가 있습니다.",

    // Council
    "Royal council": "왕실 의회",
    "Happiness {n}%": "행복도 {n}%",
    Jobs: "일자리",
    Seasons: "계절",
    Diplomacy: "외교",
    Islands: "섬",
    Army: "군대",
    "Villagers & freight": "주민과 운송",
    "Seasons & preparation": "계절과 대비",
    "Neighboring kingdoms": "이웃 왕국",
    "Outer islands": "바깥 섬",
    "Army & war": "군대와 전쟁",
    "{n1} / {n2} working": "{n2}명 중 {n1}명 일하는 중",
    "{n} idle": "{n}명 쉬는 중",
    "Next disaster in {n}s": "다음 재해까지 {n}초",
    "Harvests are down.": "수확이 줄어듭니다.",
    "Ships and freight are slow.": "배와 운송이 느려집니다.",
    "Reserves run down faster.": "비축 식량이 더 빨리 줄어듭니다.",
    "40: trade pact (from Kingdom rank)": "40: 무역 조약(왕국 등급부터)",
    "Shelters block the next disaster.": "대피소는 다음 재해를 막아 줍니다.",
    "Relations 20: no raids": "관계도 20: 습격 중단",
    "40: trade pact": "40: 무역 조약",
    "Opens at castle rank Kingdom.": "성이 왕국 등급이 되면 열립니다.",
    "Settle: {goods}": "정착 비용: {goods}",
    "Upkeep per soldier: {n1} food · {n2} gold/min": "병사 1명 유지비: 분당 식량 {n1} · 금 {n2}",
    "Remove a worker": "일꾼 빼기",
    "Assign a worker": "일꾼 배치",
    "Build farms, woodcutters, quarries or markets to create jobs.": "농장, 벌목소, 채석장, 시장을 지으면 일자리가 생깁니다.",
    "{n}s remaining": "{n}초 남음",
    protected: "대비됨",
    exposed: "무방비",
    "Next disaster in {n}s.": "다음 재해까지 {n}초.",
    "Supplies prepared.": "물자가 준비되었습니다.",
    "Shelters cost 20 wood, 10 stone, 15 food.": "대피소 비용: 목재 20, 돌 10, 식량 15.",
    "Prepare shelters": "대피소 준비",
    Ready: "준비됨",
    "Harvest festival": "수확 축제",
    Celebrate: "축제 열기",
    "Power {n}": "전투력 {n}",
    "conquered, pays tribute": "정복됨, 공물 납부",
    "trade partner": "무역 상대국",
    "relations {n}": "관계도 {n}",
    hostile: "적대적",
    "Envoy 12g": "사절 · 금 12",
    "Pact {n}g 20f": "조약 · 금 {n} · 식량 20",
    "Send scouts": "정찰대 파견",
    "Scouts return in {n}s": "정찰대가 {n}초 뒤 돌아옵니다",
    "Chart a new island": "새 섬 탐사",
    Explore: "탐험",
    "Uncharted island": "미지의 섬",
    Colony: "개척지",
    Unclaimed: "주인 없음",
    "rich in {thing}": "{thing} 풍부",
    "Beyond the fog": "안개 너머",
    Settle: "정착",

    // Army
    Spearmen: "창병",
    Swordsmen: "검병",
    "{kingdom} attacks in {n1}s with strength {n2}. Your defence: {n3} — you will hold.":
      "{kingdom|이} {n1}초 뒤 전투력 {n2|로} 쳐들어옵니다. 내 방어력: {n3} — 막아낼 수 있습니다.",
    "{kingdom} attacks in {n1}s with strength {n2}. Your defence: {n3} — recruit now!":
      "{kingdom|이} {n1}초 뒤 전투력 {n2|로} 쳐들어옵니다. 내 방어력: {n3} — 지금 병사를 모집하세요!",
    "{n1} / {n2} soldiers": "병사 {n1} / {n2}",
    "Power / defence": "전투력 / 방어력",
    "needs {tech}": "{tech} 필요",
    Recruit: "모집",
    "Build barracks (key A) to train soldiers.": "병사를 훈련하려면 병영(A 키)을 지으세요.",
    Conquest: "정복",
    Conquered: "정복됨",
    "tribute {cost} per minute": "분당 공물 {cost}",
    "Power {n1} vs your {n2}": "상대 전투력 {n1} · 내 전투력 {n2}",
    "tribute if conquered: {cost}/min": "정복 시 분당 공물: {cost}",
    Attack: "공격",
    "Win if your power beats theirs (with some luck). Victory costs a quarter of your army; defeat costs most of it.":
      "내 전투력이 상대보다 높으면 이깁니다(운도 약간 작용). 이기면 군대의 4분의 1을, 지면 대부분을 잃습니다.",

    // Treasury
    "Royal treasury": "왕실 금고",
    "Population {n1} / {n2}. A new villager arrives every {n3} seconds while there is room, 12 food and happiness above 40%. Arrival costs 8 food.":
      "인구 {n1} / {n2}. 빈자리가 있고, 식량이 12 이상이며, 행복도가 40%를 넘으면 {n3}초마다 새 주민이 옵니다. 주민이 올 때 식량 8을 씁니다.",
    "Army upkeep: {n1} soldiers eat {n2} food and cost {n3} gold per minute (included above).":
      "군대 유지비: 병사 {n1}명이 분당 식량 {n2|을} 먹고 금 {n3|이} 듭니다(위 수치에 포함).",
    "Food is running out. Build farms beside cottages and staff them in Council.":
      "식량이 바닥나고 있습니다. 오두막 옆에 농장을 짓고 의회에서 일꾼을 배치하세요.",

    // Trade
    Voyages: "항해",
    Contracts: "의뢰",
    "{kingdom} sells {cheap} cheaply and pays well for {dear}.": "{kingdom|은} {cheap|을} 싸게 팔고 {dear|을} 비싸게 삽니다.",
    "Vassal prices: 10% better.": "속국 가격: 10% 유리.",
    "Partner prices: 5% better.": "상대국 가격: 5% 유리.",
    "Each sale lowers that price for a while.": "팔 때마다 그 가격이 한동안 내려갑니다.",
    "Build a harbor to trade overseas.": "해외와 무역하려면 항구를 지으세요.",
    "{kingdom} refuses to trade until relations recover above -10.": "{kingdom|은} 관계도가 -10 위로 회복될 때까지 거래를 거부합니다.",
    "{thing} ×{n}": "{thing} ×{n}",
    "Sell {n}g": "판매 금 {n}",
    "Buy {n}g": "구매 금 {n}",
    "you have {n}": "보유 {n}",
    Sell: "판매",
    Buy: "구매",
    "Every 30s, ships two lots of the chosen good at the current price, keeping two lots in reserve.":
      "30초마다 고른 물품 2묶음을 현재 가격에 실어 보내고, 2묶음은 남겨 둡니다.",
    Off: "끔",
    "Kingdoms post one contract at a time.": "왕국들은 한 번에 의뢰를 하나씩 냅니다.",
    "Fill it for gold and +10 relations; a missed deadline costs 5 relations.": "의뢰를 채우면 금과 관계도 +10을 받고, 기한을 놓치면 관계도가 5 떨어집니다.",
    "Fulfilled so far: {n}.": "지금까지 완료: {n}건.",
    "Every kingdom serves your crown: no one is left to post contracts.": "모든 왕국이 당신의 왕관을 섬깁니다: 의뢰를 낼 왕국이 남아 있지 않습니다.",
    "The first contract arrives about a minute after your harbor opens.": "첫 의뢰는 항구를 연 뒤 약 1분 후에 옵니다.",
    "No contract right now.": "지금은 의뢰가 없습니다.",
    "The next one arrives in about {n}s.": "다음 의뢰는 약 {n}초 뒤에 옵니다.",
    "{kingdom} wants {n} {good}": "{kingdom|이} {good} {n}개를 원합니다",
    "Reward {n} gold": "보상 금 {n}",
    "{n}s left": "{n}초 남음",
    Deliver: "납품",
    "Short of {good}? Another kingdom's market may sell it.": "{good|이} 부족한가요? 다른 왕국 시장에서 살 수 있습니다.",

    // End screens and menu
    "The beacon is lit!": "등대에 불이 켜졌습니다!",
    "Your ships have connected the islands. A new age begins: discover the outer islands and found colonies to unite the archipelago.":
      "배들이 섬과 섬을 이었습니다. 새 시대가 시작됩니다: 바깥 섬을 발견하고 개척지를 세워 군도를 통일하세요.",
    "Open the royal council": "왕실 의회 열기",
    "Continue ruling": "계속 통치하기",
    "Long live the empire!": "제국이여 영원하라!",
    "From a hamlet of three villagers you raised an empire of iron and bronze. Your reign will be remembered in song.":
      "주민 셋뿐인 작은 마을에서 철과 청동의 제국을 일으켰습니다. 당신의 치세는 노래로 전해질 것입니다.",
    "Found a new kingdom": "새 왕국 세우기",
    "Start over?": "처음부터 다시 할까요?",
    "This replaces your saved kingdom.": "저장된 왕국을 덮어씁니다.",
    "Keep playing": "계속하기",
    "Replace kingdom": "왕국 바꾸기",
    "Build beside your castle, then expand toward the coast. Tap a building to inspect or upgrade it. Drag to pan, pinch or scroll to zoom.":
      "성 옆에 건물을 짓고 해안 쪽으로 넓혀 가세요. 건물을 누르면 정보를 보거나 업그레이드할 수 있습니다. 드래그로 화면을 옮기고, 핀치나 스크롤로 확대·축소합니다.",
    "Sound effects: {state}": "효과음: {state}",
    "Music: {state}": "음악: {state}",
    on: "켜짐",
    off: "꺼짐",
    "Return to island": "섬으로 돌아가기",
    "New island": "새 섬",

    // Buildings panel
    "Base output +{n} {good}/min when staffed.": "일꾼이 있으면 기본 생산량 분당 {good} +{n}.",
    "Base output +{n} {good}/min when staffed, using {inputs}/min.": "일꾼이 있으면 기본 생산량 분당 {good} +{n}, 분당 {inputs} 소모.",
    "Staffed by a villager.": "주민이 일하고 있습니다.",
    "Unstaffed: assign a worker in Council → Jobs, or this building produces nothing.":
      "일꾼 없음: 의회 → 일자리에서 일꾼을 배치하지 않으면 이 건물은 아무것도 생산하지 않습니다.",
    "Houses {n} villagers.": "주민 {n}명이 삽니다.",
    "Your best school sets the discount: −{n}% (8% per level, max 40% at Lv 5).":
      "가장 높은 레벨의 학교가 할인율을 정합니다: −{n}% (레벨당 8%, Lv 5에서 최대 40%).",
    "This temple adds {n1} happiness. All temples: +{n2} (max 25).": "이 신전은 행복도를 {n1} 올립니다. 전체 신전: +{n2} (최대 25).",
    "All towers add up to {n1} defence, but never more than your army's own power ({n2}): towers need soldiers.":
      "모든 망루를 합쳐 방어력이 최대 {n1} 오르지만, 군대 전투력({n2})을 넘지는 못합니다: 망루에는 병사가 필요합니다.",
    "Houses {n} soldiers.": "병사 {n}명이 지냅니다.",
    "Recruit in Council → Army.": "의회 → 군대에서 모집하세요.",
    "Highest level": "최고 레벨",
    "Upgrade to Lv {n}": "Lv {n} 업그레이드",
    "{building} upgraded to level {n}": "{building|이} {n}레벨로 올랐습니다",
    "Trade overseas": "해외 무역",
    "Kingdom results": "왕국 성과",
    Demolish: "철거",
    "recover 50%": "50% 회수",
    "Materials recovered": "자재를 회수했습니다",
    Meadow: "풀밭",
    Forest: "숲",
    "Rocky ridge": "바위 능선",
    "Choose a building for this tile.": "이 칸에 지을 건물을 고르세요.",

    // Decrees
    "Feed the village": "마을을 먹여라",
    "Build a farm on grass beside the castle.": "성 옆 풀밭에 농장을 지으세요.",
    "Gather timber": "목재를 모아라",
    "Place a woodcutter in a nearby forest.": "가까운 숲에 벌목소를 지으세요.",
    "Cut stone": "돌을 캐라",
    "Build a quarry on a rocky ridge.": "바위 능선에 채석장을 지으세요.",
    "Enter the Bronze Age": "청동기 시대로",
    "Learn navigation": "항해술을 익혀라",
    "Reach the sea": "바다로 나아가라",
    "Extend your settlement to a coastal meadow and build a harbor.": "해안가 풀밭까지 마을을 넓히고 항구를 지으세요.",
    "Trade abroad": "해외 무역",
    "Ship returns in {n}s": "배가 {n}초 뒤 돌아옵니다",
    "Send a ship from Trade.": "무역에서 배를 보내세요.",
    "Light the coast": "해안을 밝혀라",
    "Pick Lighthouse in the dock, then tap a glowing shore tile.": "아래에서 등대를 고른 뒤 빛나는 해안 칸을 누르세요.",
    "Build toward the shore: the lighthouse needs free grass at the water's edge.": "해안 쪽으로 건물을 넓히세요: 등대는 물가의 빈 풀밭에 지어야 합니다.",
    "Beyond the horizon": "수평선 너머로",
    "Open Council → Islands to discover and settle another island.": "의회 → 섬에서 다른 섬을 발견하고 정착하세요.",
    "Allies overseas": "바다 건너 동맹",
    "Council → Diplomacy: relations are high enough, sign a trade pact.": "의회 → 외교: 관계도가 충분합니다. 무역 조약을 맺으세요.",
    "Council → Diplomacy: send envoys (12 gold, +25 relations) until one kingdom reaches 40, then sign a pact.":
      "의회 → 외교: 한 왕국의 관계도가 40이 될 때까지 사절(금 12, 관계도 +25)을 보낸 뒤 조약을 맺으세요.",
    "Strike a bargain": "거래를 성사시켜라",
    "A kingdom wants goods: open Trade → Contracts and deliver them.": "한 왕국이 물품을 원합니다: 무역 → 의뢰에서 납품하세요.",
    "Trade in Trade → Market while you wait for a kingdom's contract.": "왕국의 의뢰를 기다리는 동안 무역 → 시장에서 거래해 보세요.",
    "Unite the archipelago": "군도를 통일하라",
    "Establish colonies on every island.": "모든 섬에 개척지를 세우세요.",
    "Dig for ore": "광석을 캐라",
    "Build a mine on a rock tile (key M).": "바위 칸에 광산(M 키)을 지으세요.",
    "All rock tiles are taken: demolish a quarry, then build a mine there.": "바위 칸이 모두 찼습니다: 채석장 하나를 철거하고 그 자리에 광산을 지으세요.",
    "Cast bronze": "청동을 주조하라",
    "Staff the foundry in Council → Jobs. It needs ore and timber.": "의회 → 일자리에서 주조소에 일꾼을 배치하세요. 광석과 목재가 필요합니다.",
    "Build a foundry (key F): it turns ore and timber into bronze.": "주조소(F 키)를 지으세요: 광석과 목재로 청동을 만듭니다.",
    "Raise a town": "읍으로 키워라",
    "Open a school": "학교를 열어라",
    "Raise a temple": "신전을 세워라",
    "Build a temple (key T) to lift happiness.": "신전(T 키)을 지어 행복도를 올리세요.",
    "Found a city": "도시를 세워라",
    "Raise an army": "군대를 일으켜라",
    "Recruit spearmen in Council → Army. Raids start now that you are a city.": "의회 → 군대에서 창병을 모집하세요. 도시가 되었으니 이제 습격이 시작됩니다.",
    "Build barracks (key A). Cities attract raiders.": "병영(A 키)을 지으세요. 도시는 약탈자를 끌어들입니다.",
    "Guard the walls": "성벽을 지켜라",
    "Build a watchtower (key W): it adds defence against raids.": "망루(W 키)를 지으세요: 습격에 맞설 방어력을 더합니다.",
    "Enter the Iron Age": "철기 시대로",
    "Forge iron": "철을 벼려라",
    "Staff the bloomery: 2 ore and 2 timber make 1 iron.": "제철로에 일꾼을 배치하세요: 광석 2와 목재 2로 철 1을 만듭니다.",
    "Build a bloomery (key B) to forge iron.": "제철로(B 키)를 지어 철을 만드세요.",
    "Conquer a kingdom": "왕국을 정복하라",
    "Train soldiers, then attack a kingdom weaker than your army in Council → Army (needs a harbor).":
      "병사를 훈련한 뒤 의회 → 군대에서 내 군대보다 약한 왕국을 공격하세요(항구 필요).",
    "Crown the capital": "수도를 세워라",
    "Proclaim a kingdom": "왕국을 선포하라",
    "Found an empire": "제국을 세워라",
    "Tap your castle and upgrade it to {rank}.": "성을 눌러 {rank|로} 승급하세요.",
    "Kingdom united": "왕국 통일",
    "Your light guides every ship.": "당신의 등불이 모든 배를 이끕니다.",
    "Reward: {cost}": "보상: {cost}",
    "Decree fulfilled: {names} · royal reward {cost}": "칙령 달성: {names} · 왕실 보상 {cost}",
    "Lighthouse unlocked: your sailors brought home beacon plans!": "등대 해금: 선원들이 등대 설계도를 가져왔습니다!",

    // Speed
    "Speed {n}×": "속도 {n}×",
    "Unlock {n}× speed": "{n}× 속도 해금",
    "Faster speeds open as your castle grows: 2× at Town, 4× at City, 8× at Capital. 4× and 8× also cost gold, once per kingdom.":
      "성이 커지면 배속이 열립니다: 읍 2×, 도시 4×, 수도 8×. 4×와 8×는 왕국마다 한 번 금을 내야 합니다.",
    "Unlock {n}× first.": "먼저 {n}×를 해금하세요.",
    Treasury: "금고",
    "Collect {n} more gold to unlock.": "해금하려면 금이 {n} 더 필요합니다.",
    "Unlock {n}×": "{n}× 해금",
    "Keep {n}×": "{n}× 유지",

    // Kingdoms, islands and the realm
    Rosehaven: "로즈헤이븐",
    "Iron Coast": "철의 해안",
    "Sunward League": "선워드 동맹",
    "Cedar Cay": "삼나무 섬",
    "Marble Reach": "대리석 곶",
    "Orchard Atoll": "과수원 환초",
    "Assign villagers to workplaces. Goods travel to your castle.": "주민을 일터에 배치하세요. 물자는 성으로 운반됩니다.",
    "Your beacon lights the sea. Your castle can now become a Capital.": "등대가 바다를 밝힙니다. 이제 성을 수도로 승급할 수 있습니다.",
    "The weather has cleared.": "날씨가 갰습니다.",
    "The weather has cleared. Rebuild your reserves.": "날씨가 갰습니다. 비축분을 다시 채우세요.",
    "{event} forecast.": "{event} 예보.",
    "Stock supplies or prepare shelters.": "물자를 비축하거나 대피소를 준비하세요.",
    "A {event} has arrived.": "{event|이} 닥쳤습니다.",
    "Your preparations protect the kingdom.": "대비해 둔 덕분에 왕국이 무사합니다.",
    "Your peaceful kingdom will be safe.": "평화로운 왕국이라 안전합니다.",
    "Your peaceful kingdom is unharmed.": "평화로운 왕국이라 피해가 없습니다.",
    "Production and morale are under strain.": "생산과 사기가 흔들리고 있습니다.",
    "Hungry, unpaid soldiers deserted. Keep food and gold in store.": "굶주리고 급료를 못 받은 병사들이 탈영했습니다. 식량과 금을 비축하세요.",
    "Food shortages drove a villager away. Staff farms and build a reserve.": "식량이 모자라 주민 한 명이 떠났습니다. 농장에 일꾼을 배치하고 비축분을 쌓으세요.",
    "Scouts discovered {island}.": "정찰대가 {island|을} 발견했습니다.",
    "Establish a colony to receive {thing}.": "개척지를 세우면 {thing|을} 받을 수 있습니다.",
    "{kingdom} turned back: the raid was called off.": "{kingdom|이} 돌아갔습니다: 습격이 취소되었습니다.",
    "Your soldiers repelled {kingdom} and seized {n} gold.": "병사들이 {kingdom|을} 물리치고 금 {n|을} 빼앗았습니다.",
    "{kingdom} raided your lands: a fifth of your stores and a villager were lost. Recruit soldiers, or send envoys: kingdoms with relations of 20 or more do not raid.":
      "{kingdom|이} 영토를 약탈했습니다: 비축분의 5분의 1과 주민 한 명을 잃었습니다. 병사를 모집하거나 사절을 보내세요: 관계도 20 이상인 왕국은 습격하지 않습니다.",
    "{kingdom} is marching on you with strength {n1}. Your defence is {n2}. Recruit soldiers in Council → Army, or calm them with an envoy.":
      "{kingdom|이} 전투력 {n1|로} 진군해 옵니다. 내 방어력은 {n2}입니다. 의회 → 군대에서 병사를 모집하거나 사절을 보내 달래세요.",
    "{kingdom} asks for {n1} {good} within 3 minutes: {n2} gold and better relations.":
      "{kingdom|이} 3분 안에 {good} {n1}개를 요청합니다: 보상은 금 {n2}과 관계 개선입니다.",
    "The contract for {kingdom} expired unfilled.": "{kingdom}의 의뢰가 기한을 넘겼습니다.",
    "Relations cooled.": "관계가 나빠졌습니다.",
    "{kingdom} is grateful: {n} gold paid and relations improved.": "{kingdom|이} 고마워합니다: 금 {n|을} 받고 관계가 좋아졌습니다.",
    "Choose a workplace assignment.": "배치할 일터를 고르세요.",
    "No villagers work here.": "여기서 일하는 주민이 없습니다.",
    "Every villager already has a job.": "모든 주민이 이미 일하고 있습니다.",
    "Build another workplace first.": "먼저 일터를 하나 더 지으세요.",
    "Your kingdom is already prepared.": "왕국은 이미 대비를 마쳤습니다.",
    "Prepare before the next disaster arrives.": "다음 재해가 오기 전에 대비하세요.",
    "Shelters and reserves are ready for the next disaster.": "다음 재해에 대비한 대피소와 비축분이 준비되었습니다.",
    "A harvest festival lifts spirits across the island.": "수확 축제로 섬 전체의 사기가 올랐습니다.",
    "Scouts are already at sea.": "정찰대가 이미 바다에 나가 있습니다.",
    "Every outer island has been discovered.": "바깥 섬을 모두 발견했습니다.",
    "Scouts set sail for new shores.": "정찰대가 새 해안을 찾아 출항했습니다.",
    "Discover this island first.": "먼저 이 섬을 발견하세요.",
    "This island already has a colony.": "이 섬에는 이미 개척지가 있습니다.",
    "A new colony on {island} now sends regular cargo home.": "{island}의 새 개척지가 정기적으로 화물을 보내옵니다.",
    "Choose a market and a good.": "시장과 물품을 고르세요.",
    "Your people do not know {thing} yet.": "백성들은 아직 {thing|을} 모릅니다.",
    "Choose a kingdom.": "왕국을 고르세요.",
    "Choose a good.": "물품을 고르세요.",
    "No contract is open.": "열린 의뢰가 없습니다.",
    "Choose a unit.": "병종을 고르세요.",
    "Your barracks are full. Build or upgrade barracks.": "병영이 가득 찼습니다. 병영을 더 짓거나 업그레이드하세요.",
    "Keep at least three villagers at home.": "주민을 최소 3명은 남겨 두어야 합니다.",
    "{kingdom} already serves your crown.": "{kingdom|은} 이미 당신의 왕관을 섬깁니다.",
    "You have a trade pact with {kingdom}.": "{kingdom|과} 무역 조약을 맺은 상태입니다.",
    "Recruit soldiers first.": "먼저 병사를 모집하세요.",
    "Build barracks first.": "먼저 병영을 지으세요.",
    "Build a harbor to ship the goods.": "물품을 보내려면 항구를 지으세요.",
    "Your army needs a harbor to sail to war.": "군대가 바다 건너 싸우러 가려면 항구가 필요합니다.",
    "Defend your lands first.": "먼저 영토를 지키세요.",
    "{kingdom} has fallen!": "{kingdom|이} 함락되었습니다!",
    "{n1} gold looted, {n2} soldiers lost.": "금 {n1|을} 약탈하고 병사 {n2}명을 잃었습니다.",
    "It now pays tribute.": "이제 공물을 바칩니다.",
    "Your army was beaten back by {kingdom} and lost {n} soldiers.": "군대가 {kingdom}에 밀려 병사 {n}명을 잃었습니다.",
    "Choose a neighboring kingdom.": "이웃 왕국을 고르세요.",
    "Relations are already excellent.": "관계가 이미 아주 좋습니다.",
    "Your envoy improved relations with {kingdom}.": "사절 덕분에 {kingdom|과} 관계가 좋아졌습니다.",
    "A trade agreement is already active.": "이미 무역 조약을 맺었습니다.",
    "{kingdom} already pays you tribute.": "{kingdom|은} 이미 공물을 바치고 있습니다.",
    "Send envoys to reach 40 relations first.": "먼저 사절을 보내 관계도를 40까지 올리세요.",
    "Trade agreement signed with {kingdom}.": "{kingdom|과} 무역 조약을 맺었습니다.",
    "Regular gold cargo will arrive.": "정기적으로 금 화물이 들어옵니다.",
    "Choose a kingdom action.": "왕국에 할 행동을 고르세요.",

    "Short of {names}": "{names} 부족",
    "Short of {names}: working at {n}% speed.": "{names} 부족: {n}% 속도로 일하는 중.",
    "Staff or build more {names}.": "{names}에 일꾼을 더 두거나 더 지으세요.",

    // Castle ladder: each rank opens an age (Bronze/Iron simplification)
    "Upgrade your castle to {rank} first.": "먼저 성을 {rank|로} 승급하세요.",
    "Your best school cuts upgrade and castle costs by 8% per level (up to 40%).": "가장 좋은 학교가 레벨마다 강화·성 승급 비용을 8%씩 줄입니다(최대 40%).",
    "Adds 3 defence per level, up to your army's own power.": "레벨마다 방어력 +3, 군대 전투력만큼까지만 더해집니다.",
    "Guides your ships home after three voyages. A Capital needs one.": "항해 3회 뒤 세울 수 있으며 배들을 고향으로 이끕니다. 수도가 되려면 필요합니다.",
    "Bronze Age: +30% timber and stone. Mines, foundries, markets and schools.": "청동기 시대: 목재·돌 +30%. 광산, 주조소, 시장, 학교.",
    "Harbors and voyages, temples and barracks.": "항구와 항해, 신전과 병영.",
    "Iron Age: iron ploughs (+25% food), +20% ore. Bloomeries, watchtowers and swordsmen.": "철기 시대: 철 쟁기(식량 +25%), 광석 +20%. 제철로, 망루, 검병.",
    "Build a harbor (City) to reach the other kingdoms.": "다른 왕국과 교류하려면 항구를 지으세요(도시부터).",
    "Build a harbor to explore.": "탐험하려면 항구를 지으세요.",
    "Build a harbor (City) to send ships.": "배를 보내려면 항구를 지으세요(도시부터).",
    "Build a harbor (City) to trade overseas.": "해외와 거래하려면 항구를 지으세요(도시부터).",
    "Empire!": "제국 달성!",
    "From a village of three to an empire across the sea. Your reign is complete, and you can keep ruling as long as you like.":
      "주민 셋의 마을에서 바다 건너 제국까지. 통치를 완성했습니다. 원하는 만큼 계속 다스릴 수 있습니다.",
    "Bronze Age · mines, foundries, markets, schools · a kingdom trait": "청동기 시대 · 광산, 주조소, 시장, 학교 · 왕국 특성 선택",
    "harbors and voyages, temples, barracks and spearmen · raids begin": "항구와 항해, 신전, 병영과 창병 · 습격 시작",
    "Iron Age · bloomeries, watchtowers, swordsmen": "철기 시대 · 제철로, 망루, 검병",
    "outer islands, trade pacts and conquest": "바깥 섬, 무역 조약과 정복",
    "the Empire: the goal of your reign": "제국: 통치의 최종 목표",
    "Unlocks: {names}": "새로 열림: {names}",
    "Your castle is now a {rank}! New: {names}": "성이 이제 {rank}입니다! 새로 열림: {names}",
    "New land rises from the sea.": "바다에서 새 땅이 솟아오릅니다.",
    "Choose a kingdom trait": "왕국 특성 고르기",
    "Kingdom trait": "왕국 특성",
    "Lighthouse lit (3 voyages, then build it on the coast)": "등대 점화(항해 3회 뒤 해안에 건설)",
    // Construction
    "Under construction": "건설 중",
    "Upgrading to Lv {n}": "Lv {n} 업그레이드 중",
    "{building} is ready.": "{building} 완공.",
    "Builders are still at work here.": "아직 공사 중입니다.",
    "Cancel · recover 50%": "공사 취소 · 자재 50% 회수",
    "Replace with a mine": "광산으로 바꾸기",
    "The lighthouse is lit! Your castle can now become a Capital.": "등대가 밝혀졌습니다! 이제 성을 수도로 승급할 수 있습니다.",
    "Make room": "살 곳을 마련하라",
    "Build a cottage: more villagers, more taxes.": "오두막을 지으세요: 주민이 늘고 세금도 늘어납니다.",
    "Choose a specialty": "특성을 정하라",
    "Tap the castle and choose what your kingdom is known for.": "성을 눌러 왕국의 특성을 고르세요.",
    "Build a school (key S): upgrades and castle ranks get cheaper.": "학교(S 키)를 지으세요: 강화와 성 승급 비용이 줄어듭니다.",
    "Build a harbor on a coastal meadow.": "해안 풀밭에 항구를 지으세요.",
    "Recruit spearmen in Council → Army.": "의회 → 군대에서 창병을 모집하세요.",
    "Raids have begun.": "습격이 시작되었습니다.",
    "Your empire is complete. Keep ruling as long as you like.": "제국이 완성되었습니다. 원하는 만큼 계속 다스리세요.",
    GOAL: "목표",
    EMPIRE: "제국",
    "EMPIRE {n1}/{n2}": "제국 {n1}/{n2}",
    "{n}% on upgrades and ranks": "강화·성 승급 비용 {n}%",
    "Fill open jobs automatically": "빈 일자리 자동 배치",
    "Power {n1} (±15%) vs {n2}": "전투력 {n1}(±15%) 대 {n2}",
    "Losses (win / defeat) {n1} / {n2}": "병력 손실(승리 / 패배) {n1} / {n2}",
    "Conquer {n} gold": "정복 시 금 {n}",
    "Tribute {names}/min": "분당 공물 {names}",
    "Build beside your castle and tap the castle to grow it. Each castle rank opens a new age: Town brings bronze, City the sea, Capital iron, Kingdom the wider world. Raise an Empire to win. Your island saves automatically.":
      "성 옆에 건물을 짓고 성을 눌러 키우세요. 성 등급마다 새 시대가 열립니다: 읍은 청동, 도시는 바다, 수도는 철, 왕국은 더 넓은 세계. 제국을 세우면 승리합니다. 섬은 자동으로 저장됩니다.",
    "Keys: 1–7 basics · M mine · F foundry · B bloomery · S school · T temple · A barracks · W tower · 8 trade · C council · Space pause · Esc cancel · Shift-click to build repeatedly":
      "단축키: 1–7 기초 건물 · M 광산 · F 주조소 · B 제철로 · S 학교 · T 신전 · A 병영 · W 망루 · 8 무역 · C 의회 · Space 일시정지 · Esc 취소 · Shift+클릭 연속 건설",
    "Grow a village into an empire.": "작은 마을을 제국으로 키우세요.",
    "Build farms, woodcutters and quarries.": "농장, 벌목소, 채석장을 지으세요.",
    "Tap the castle to grow it: each rank opens a new age.": "성을 눌러 키우세요: 등급마다 새 시대가 열립니다.",
    "Raise your castle to Empire to win.": "성을 제국까지 키우면 승리합니다.",
    // New game, traits and emergencies (strategy.js)
    Peace: "평화",
    Normal: "보통",
    Hard: "어려움",
    "New kingdom": "새 왕국",
    "Peace protects against disasters and raids. Hard raids are 40% stronger.": "평화 모드는 재난과 습격을 막아 줍니다. 어려움에서는 습격이 40% 강해집니다.",
    "Replace saved kingdom and play": "저장된 왕국을 교체하고 시작",
    Cancel: "취소",
    Farmers: "농부",
    "Farms +35%": "농장 +35%",
    Smiths: "대장장이",
    "Mines, foundries and bloomeries +30%": "광산·주조소·제철로 +30%",
    Sailors: "선원",
    "Voyages 30% faster": "항해 30% 단축",
    Warriors: "전사",
    "Army power +25%": "군대 전투력 +25%",
    Scholars: "학자",
    "Upgrade and castle costs −15%": "강화·성 승급 비용 −15%",
    "Your kingdom is known for its {trait}: {names}.": "왕국의 특성: {trait} · {names}.",
    "As a Town, your kingdom chooses one lasting specialty.": "읍이 되면 왕국의 영구 특성을 하나 고릅니다.",
    "Choose what your Town is known for. The choice lasts for the rest of the game.": "읍의 특성을 고르세요. 한 번 고르면 끝까지 유지됩니다.",
    "Placement matters: a farm beside two farms makes 25% more, a mine lifts a neighbouring foundry or bloomery by 20%, and a harbor lifts a neighbouring market by 25%.":
      "배치가 중요합니다: 농장 두 곳 옆의 농장은 25% 더 생산하고, 광산은 옆 주조소·제철로를 20%, 항구는 옆 시장을 25% 높입니다.",
    "Incoming raid": "습격 경보",
    "Disaster relief": "재난 긴급 지원",
    "Emergency shelters": "긴급 대피소",
    "Import 70 food": "식량 70 긴급 수입",
    "Merchants arrive": "상인단의 방문",

    // Achievements
    Achievements: "업적",
    Explorer: "탐험가",
    "Settle every outer island.": "바깥 섬을 모두 개척하세요.",
    "Achievement: {name}": "업적 달성: {name}",
    "Perks earned: {names}.": "얻은 보너스: {names}.",
    "No perks earned yet.": "아직 얻은 보너스가 없습니다.",
    costs: "비용",
    "upgrade costs": "강화·승급 비용",
    defence: "방어력",
    Builder: "건설자",
    Architect: "대건축가",
    "Master craftsman": "장인",
    "Bustling streets": "북적이는 거리",
    Metropolis: "대도시",
    "Royal hoard": "왕실 금고",
    Seafarer: "뱃사람",
    "Merchant prince": "거상",
    Scholar: "학자",
    "Shield of the realm": "왕국의 방패",
    Bulwark: "철벽",
    "Great host": "대군",
    Conqueror: "정복자",
    Diplomat: "외교관",
    "Lord of the seas": "바다의 군주",
    Weathered: "역경을 견딘 자",
    Emperor: "황제",
    "Have {n} buildings.": "건물 {n}채를 지으세요.",
    "Upgrade a building to level 5.": "건물 하나를 5레벨까지 올리세요.",
    "Reach {n} villagers.": "주민 {n}명을 모으세요.",
    "Hold 1000 gold at once.": "금 1000을 한꺼번에 모으세요.",
    "Complete 10 trading voyages.": "무역 항해를 10번 마치세요.",
    "Fulfil 5 contracts.": "계약을 5건 완수하세요.",
    "Learn every technology.": "모든 기술을 익히세요.",
    "Repel {n} raids.": "습격을 {n}번 막아내세요.",
    "Command 20 soldiers.": "병사 20명을 거느리세요.",
    "Conquer a kingdom.": "왕국 1곳을 정복하세요.",
    "Hold trade pacts with 2 kingdoms.": "왕국 2곳과 무역 조약을 맺으세요.",
    "Make every kingdom a partner or vassal.": "모든 왕국을 무역 상대나 속국으로 만드세요.",
    "Live through 10 storms, droughts or famines.": "폭풍, 가뭄, 기근을 10번 견디세요.",
    "Raise your castle to Empire.": "성을 제국까지 키우세요.",
  };

  // Emoji and markers around a phrase stay where they are.
  const marks = "\\s·⚔📜👑⛵★✓✗⚠🏰⏩❗▲▼🗼🌐🏆⛏🔨○\\uFE0F";
  const edges = new RegExp("^([" + marks + "]*)([\\s\\S]*?)([" + marks + "]*)$", "u");
  const latin = /[A-Za-z]/;
  // Latin that may remain in Korean text.
  const allowed = /\bLv\b|Island Kingdoms|English|Shift|Space|Esc|\b[A-Z]\b/g;
  const lists = ["cost", "names", "inputs", "cheap", "dear"];
  const number = "([-+−]?\\d[\\d.,]*[k%]?)";
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = Object.keys(ko)
    .filter((key) => key.includes("{"))
    .map((key) => {
      const names = [];
      const source = key
        .split(/(\{\w+\})/)
        .map((part) => {
          const m = /^\{(\w+)\}$/.exec(part);
          if (!m) return escape(part);
          names.push(m[1]);
          if (/^n\d*$/.test(m[1])) return number;
          if (m[1] === "k") return "([A-Z0-9])";
          // Only list placeholders may span commas and dots; a single word
          // must not swallow "food, 7.2 gold".
          return lists.includes(m[1]) ? "(.+?)" : "([^,·]+?)";
        })
        .join("");
      return { re: new RegExp("^" + source + "$"), names, to: ko[key], weight: key.replace(/\{\w+\}/g, "").length };
    })
    .sort((a, b) => b.weight - a.weight);

  // Which particle follows a word: by its final consonant (batchim).
  const particles = { 이: ["이", "가"], 가: ["이", "가"], 을: ["을", "를"], 를: ["을", "를"], 은: ["은", "는"], 는: ["은", "는"], 과: ["과", "와"], 와: ["과", "와"] };
  function batchim(word) {
    const c = word.trim().slice(-1);
    const code = c.charCodeAt(0) - 0xac00;
    if (code >= 0 && code < 11172) return code % 28;
    if (/\d/.test(c)) return [1, 8, 0, 1, 0, 0, 1, 8, 8, 0][+c]; // 영 일 이 삼 사 오 육 칠 팔 구
    return 0;
  }
  function particle(word, p) {
    const final = batchim(word);
    if (p === "로" || p === "으로") return word + (final && final !== 8 ? "으로" : "로");
    const pair = particles[p];
    return pair ? word + (final ? pair[0] : pair[1]) : word + p;
  }
  function fill(template, vars) {
    return template.replace(/\{(\w+)(?:\|([^}]+))?\}/g, (_, name, p) =>
      p ? particle(String(vars[name]), p) : String(vars[name]),
    );
  }
  const settled = (text) => !latin.test(text.replace(allowed, ""));
  const lower = {};
  for (const key of Object.keys(ko)) lower[key.toLowerCase()] ??= ko[key];
  const lookup = (text) => ko[text] ?? lower[text.toLowerCase()];

  // A whole phrase: exact, or a pattern whose captures all translate.
  function whole(text, depth) {
    const exact = lookup(text);
    if (exact !== undefined) return exact;
    if (depth > 5) return null;
    for (const p of patterns) {
      const m = p.re.exec(text);
      if (!m) continue;
      const vars = {};
      let ok = true;
      p.names.forEach((name, i) => {
        let value = m[i + 1];
        if (ok && latin.test(value) && !/^n\d*$|^k$/.test(name)) {
          value = phrase(value, depth + 1);
          if (!settled(value)) ok = false;
        }
        vars[name] = value;
      });
      if (ok) return fill(p.to, vars);
    }
    return null;
  }
  // Longer texts fall back to their parts: clauses, sentences, list items.
  const splits = [
    [/ — /, " — "],
    [/(?<=[.!?])\s+(?=\S)/, " "],
    [/ · /, " · "],
    [/, /, ", "],
  ];
  const missing = new Set();
  function phrase(text, depth = 0) {
    const [, before, middle, after] = edges.exec(text);
    if (!latin.test(middle)) return text;
    const found = whole(middle, depth);
    if (found !== null) return before + found + after;
    for (const [re, glue] of splits) {
      const parts = middle.split(re);
      if (parts.length > 1) return before + parts.map((part) => phrase(part, depth + 1)).join(glue) + after;
    }
    if (missing.size < 200) missing.add(middle); // for debugging only
    return text;
  }
  const cache = new Map();
  function t(text) {
    if (lang !== "ko" || !text || !latin.test(text)) return text;
    let out = cache.get(text);
    if (out === undefined) {
      if (cache.size > 5000) cache.clear();
      out = phrase(text);
      cache.set(text, out);
    }
    return out;
  }

  function preferred() {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved in languages) return saved;
    } catch {}
    const wanted = (typeof navigator !== "undefined" && (navigator.languages || [navigator.language])) || [];
    for (const tag of wanted) {
      const code = String(tag || "").split("-")[0].toLowerCase();
      if (code in languages) return code;
    }
    return "en";
  }
  let lang = preferred();

  // Translate the page as it changes.
  function watch() {
    if (typeof document === "undefined" || lang === "en") return;
    document.documentElement.lang = lang;
    const written = new WeakMap(); // text node -> the value we last wrote
    const text = (node) => {
      const value = node.nodeValue;
      if (written.get(node) === value) return;
      const out = t(value);
      written.set(node, out);
      if (out !== value) node.nodeValue = out;
    };
    const labels = (el) => {
      for (const name of ["title", "aria-label"]) {
        const value = el.getAttribute(name);
        if (!value) continue;
        const out = t(value);
        if (out !== value) el.setAttribute(name, out);
      }
    };
    const walk = (root) => {
      if (root.nodeType === 3) return text(root);
      if (root.nodeType !== 1 || root.tagName === "SCRIPT" || root.tagName === "STYLE") return;
      labels(root);
      const walker = document.createTreeWalker(root, 5); // elements and text
      for (let node = walker.nextNode(); node; node = walker.nextNode())
        if (node.nodeType === 3) text(node);
        else if (node.tagName !== "SCRIPT" && node.tagName !== "STYLE") labels(node);
    };
    walk(document.body);
    new MutationObserver((records) => {
      for (const r of records)
        if (r.type === "characterData") text(r.target);
        else if (r.type === "attributes") labels(r.target);
        else r.addedNodes.forEach(walk);
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["title", "aria-label"],
    });
  }

  return {
    languages,
    get lang() {
      return lang;
    },
    t,
    missing,
    ko,
    watch,
    // Tests switch without reloading; the game saves and reloads instead.
    use(code) {
      lang = code in languages ? code : "en";
      cache.clear();
    },
    set(code) {
      try {
        localStorage.setItem(storageKey, code);
      } catch {}
      location.reload();
    },
  };
})();
I18n.watch();
