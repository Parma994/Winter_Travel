// data/tampere_places.js - 일상 탭 '＋ 일정 추가'에서 고르는 탐페레 장소 추천 목록
// 여기에 장소를 추가하면 일정 추가 팝업의 목록에 자동으로 나타남 (아래 분류 순서대로 묶여서 보임)
//   id: 영문 이름표 (겹치면 안 됨, 방문 횟수를 세는 기준이라 한 번 정하면 바꾸지 않기)
//   icon: 이모지 / name: 장소 이름 / category: 아래 분류의 key 중 하나 ('자연', '시내', '문화', '사우나', '카페')
//   desc: 한 줄 설명 (목록에 보임) / tip: 자세한 정보 (선택, 일정에 넣으면 💡로 보임)
//   warn: 휴관·기간 주의 (선택, 목록과 일정에 ⚠️ 주황 표시)
//   map: Google 지도 검색어 (선택, "지도 ↗" 링크) / coords: [위도, 경도] (선택, 일정 추가 팝업 지도와 일정 카드 지도에 핀)
//     (Google 지도에서 장소를 길게 누르거나 우클릭하면 나오는 두 숫자)
// 지난 날짜 일정에 들어간 장소는 'n회 방문'으로 표시됨
// 시간·가격·전시 기간은 2026년 12월에 찾아본 정보라 바뀔 수 있음 (가기 전에 공식 사이트 확인)

// 1. 분류 (목록에 보이는 순서, 장소가 하나도 없는 분류는 숨겨짐)
const TAMPERE_CATEGORIES = [
    { key: '자연', icon: '🌲', name: '공원 · 호숫가 · 산책길' },
    { key: '시내', icon: '🏛️', name: '역사 지구 · 광장 · 시장 · 건축물' },
    { key: '문화', icon: '🖼️', name: '전망대 · 미술관 · 박물관' },
    { key: '사우나', icon: '🧖', name: '들르기 좋은 사우나' },
    { key: '카페', icon: '☕', name: '분위기 좋은 카페 · 베이커리' }
];

// 1월 내내 못 가는 곳은 뺌: 라우하니에미 사우나 (공사, 2027년 5~6월 재개장 예상), 아무리 노동자 주택 박물관 (여름만 개관)
// 2. 장소 (분류별로 모아 두면 고치기 편함, 순서는 목록에 보이는 순서)
const TAMPERE_PLACES = [
    // 🌲 자연: 공원 · 호숫가 · 산책길
    { id: 'koskipuisto', icon: '🌊', name: '코스키푸이스토 & 탐메르코스키 급류', category: '자연', desc: '도심을 가로지르는 얼지 않는 급류와 강변 산책로',
        tip: '피쿠 카코넨 놀이터와 야외 운동 공간이 있는 대표 도심 공원', map: 'Koskipuisto Tampere', coords: [61.49941, 23.7655] },
    { id: 'pyynikki', icon: '🌲', name: '퓌닉키 능선 & 전망타워', category: '자연', desc: '세계에서 가장 높은 자갈 능선 위 숲길',
        tip: '전망타워에 오르면 두 호수 설경이 한눈에, 매일 9~20시 (타워 성인 €3 · 4~15세 €2, 1층 도넛 카페는 입장 무료)', map: 'Pyynikin näkötorni', coords: [61.49638, 23.73196] },
    { id: 'pispala', icon: '🏘️', name: '피스팔라 언덕 & 계단', category: '자연', desc: '알록달록한 목조 주택이 이어지는 옛 노동자 마을',
        tip: '긴 계단을 오르면 나시얘르비·퓌해얘르비 두 호수가 보임, 최고령 공공 사우나 라야포르티도 이 동네', map: 'Pispala Tampere', coords: [61.50106, 23.71688] },
    { id: 'nasinpuisto', icon: '⛲', name: '내시 공원 (Näsinpuisto)', category: '자연', desc: '분수·조각상과 나시얘르비 호수 전망 산책로',
        tip: '공원 안 저택이 밀라비다 박물관, 내시네울라 타워와도 가까움', map: 'Näsinpuisto Tampere', coords: [61.50395, 23.75401] },
    { id: 'kirjastonpuisto', icon: '📚', name: '키랴스톤푸이스토 (Kirjastonpuisto)', category: '자연', desc: '중앙 광장 옆, 급류를 낀 공원 (옛 도서관 건물 라이쿠)',
        tip: '이름은 "도서관 공원"이지만 지금의 메초 시립도서관은 걸어서 10분쯤 (약 600m)', map: 'Kirjastonpuisto Tampere', coords: [61.49944, 23.76199] },
    { id: 'sorsapuisto', icon: '🦆', name: '소르사푸이스토 (Sorsapuisto)', category: '자연', desc: '탐페레 홀(무민 박물관) 맞은편 도심 공원',
        tip: '무민 박물관 · 푸스티 베이커리와 묶어서 가기 좋음', map: 'Sorsapuisto Tampere', coords: [61.49723, 23.78125] },
    { id: 'nottbeck', icon: '🌿', name: '빌헬름 폰 노트벡 공원', category: '자연', desc: '핀레이슨 궁전을 둘러싼 고풍스러운 역사 공원',
        tip: '핀레이슨 지구 산책과 같이', map: 'Wilhelm von Nottbeckin puisto', coords: [61.50299, 23.75589] },
    { id: 'hatanpaa', icon: '🌳', name: '하탄패 수목원 (Hatanpää)', category: '자연', desc: '퓌해얘르비 호숫가를 따라 고요하게 걷는 수목원',
        tip: '도심에서 남쪽으로 약 3km, 장미 정원은 여름용이라 겨울엔 눈 덮인 호숫가 산책', map: 'Hatanpään arboretum', coords: [61.4812, 23.75136] },
    { id: 'siilinkari', icon: '⛸️', name: '나시얘르비 호변 & 실린카리 등대 섬', category: '자연', desc: '호숫가를 따라 평탄하게 걷기 좋은 길',
        tip: '얼음이 충분히 두꺼워지면 호수 위에 스케이트 길이 열리고, 스케이팅 투어가 실린카리 섬 옆 텐트 카페에 들름',
        warn: '얼음 위는 시 공지로 안전 확인 후에만', map: 'Siilinkari Tampere', coords: [61.5177, 23.75426] },
    { id: 'kauppi', icon: '🌲', name: '카우피–니하마 숲길', category: '자연', desc: '도심 동쪽의 넓은 침엽수림 산책·아웃도어 구역',
        tip: '본격적인 겨울 숲을 느끼고 싶을 때', map: 'Kauppi Niihama Tampere', coords: [61.50948, 23.81107] },
    { id: 'hervantajarvi', icon: '🏞️', name: '헤르반타얘르비 (Hervantajärvi)', category: '자연', desc: '트램으로 닿는 남동쪽 외곽 숲과 호수',
        tip: '트램 3번 종점이 헤르반타얘르비', map: 'Hervantajärvi', coords: [61.43088, 23.85411] },
    { id: 'epila', icon: '🌲', name: '에필래 숲 (Epilä)', category: '자연', desc: '도심 서쪽 외곽의 숲, 15홀 프리스비 골프 코스',
        tip: '코스는 24시간 개방 (Rankasillankatu 7)', map: 'Epilän frisbeegolfrata', coords: [61.50639, 23.67087] },

    // 🏛️ 시내: 역사 지구 · 광장 · 시장 · 건축물
    { id: 'finlayson', icon: '🏭', name: '핀레이슨 지구 (Finlayson)', category: '시내', desc: '19세기 붉은 벽돌 방직공장을 고친 단지',
        tip: '카페·상점·플레브나 영화관, 베르스타스·스파이 박물관·탐페레 미술관 임시 전시장이 모두 이 안', map: 'Finlayson Tampere', coords: [61.50193, 23.75545] },
    { id: 'tallipiha', icon: '🐴', name: '탈리피하 (Tallipiha)', category: '시내', desc: '핀레이슨의 옛 마구간을 1880년대 모습으로 복원한 공방·카페 마당',
        tip: '입장 무료, 카페 매일 10~20시 (1/3까지는 18시) · 가게 평일 11~18, 주말 11~16', map: 'Tallipiha Tampere', coords: [61.50336, 23.75455] },
    { id: 'kauppahalli', icon: '🥐', name: '탐페레 마켓홀 (Kauppahalli)', category: '시내', desc: '1901년 문을 연 실내 시장, 작은 가게 30여 곳',
        tip: '월~금 9~18 · 토 9~16 (일요일 영업 안내 없음), 퓌닉키 도넛과 불랑제리 마르코 지점도 있음', map: 'Tampereen kauppahalli', coords: [61.49693, 23.75879] },
    { id: 'keskustori', icon: '✨', name: '케스쿠스토리 중앙 광장', category: '시내', desc: '구시청사와 구교회가 있는 도심 중심 광장',
        tip: '건물 외벽 빛 영상: 무민 \'한겨울\' 매일 16~22시, 1/4~1/11은 피쿠 카코넨 50주년 영상',
        warn: '무민 영상은 1/3(일)까지 · 탐페레 도착 날 저녁이 마지막 기회', map: 'Keskustori Tampere', coords: [61.49802, 23.76083] },
    { id: 'laukontori', icon: '🛶', name: '라우콘토리 (Laukontori)', category: '시내', desc: '퓌해얘르비 호숫가의 시장 광장 겸 항구', map: 'Laukontori Tampere', coords: [61.49492, 23.76015] },
    { id: 'tammelantori', icon: '🧺', name: '탐멜란토리 (Tammelantori)', category: '시내', desc: '현지인 일상이 보이는 야외 장터 광장',
        tip: '연중 열림, 평일 6~22 · 토 6~16 (겨울엔 가게가 적음)', map: 'Tammelantori Tampere', coords: [61.50171, 23.77875] },
    { id: 'hiedanranta', icon: '🎨', name: '히에단란타 문화지구', category: '시내', desc: '트램으로 가는 옛 공장 지대의 문화 구역, 그래피티 거리',
        tip: '중앙 광장에서 트램 1번으로 15분 안쪽, 리엘라흐티 저택의 카페 카르타노와 같이', map: 'Hiedanranta Tampere', coords: [61.51557, 23.68256] },
    { id: 'cathedral', icon: '⛪', name: '탐페레 대성당', category: '시내', desc: '1907년 완공된 내셔널 로맨틱 양식 성당, 무료 입장',
        tip: '휴고 심베리의 독특한 내부 벽화로 유명', map: 'Tampereen tuomiokirkko', coords: [61.50252, 23.76983] },
    { id: 'oldchurch', icon: '⛪', name: '구교회 (Vanha kirkko)', category: '시내', desc: '중앙 광장에 있는 노란 목조 교회', map: 'Tampereen Vanha kirkko', coords: [61.49857, 23.76111] },
    { id: 'orthodox', icon: '⛪', name: '정교회 성당', category: '시내', desc: '1899년 완공된 양파 모양 지붕의 정교회 성당', map: 'Tampereen ortodoksinen kirkko', coords: [61.49525, 23.77194] },
    { id: 'kaleva', icon: '⛪', name: '칼레바 교회', category: '시내', desc: '동쪽 칼레바 지역의 높은 콘크리트 모더니즘 교회', map: 'Kalevan kirkko', coords: [61.49913, 23.79396] },
    { id: 'metso', icon: '📖', name: '탐페레 시립도서관 메초 (Metso)', category: '시내', desc: '큰들꿩(metso)을 닮은 독특한 건축의 중앙도서관',
        tip: '월~금 9~20 · 토 10~16 · 일 11~17',
        warn: '1/1·1/6 휴관, 1/5은 17시까지', map: 'Pääkirjasto Metso Tampere', coords: [61.49818, 23.75052] },
    { id: 'sculptures', icon: '🗿', name: '도심 조각상 찾기 산책', category: '시내', desc: '도심을 걸으며 공공 조각상을 하나씩 찾아보기' },

    // 🖼️ 문화: 전망대 · 미술관 · 박물관
    { id: 'sarkanniemi', icon: '🗼', name: '내시네울라 전망타워 (Näsinneula)', category: '문화', desc: '168m 전망타워, 겨울에도 전망대·아쿠아리움 운영',
        tip: '야외 전망대는 운영 안 함 (실내 전망대에서 관람)',
        warn: '꼭대기 회전 레스토랑은 12/20~1/30 휴무', map: 'Näsinneula', coords: [61.50497, 23.74329] },
    { id: 'moomin', icon: '🧸', name: '무민 박물관', category: '문화', desc: '탐페레 홀 안의 세계 유일 무민 박물관',
        tip: '화~금 10~18 · 토·일 9~17 (월 휴관), 성인 €18 · 학생 €9 (2026년 기준), 무민 머그 전시 Muumimukimania 진행 중', map: 'Muumimuseo Tampere', coords: [61.49607, 23.7829] },
    { id: 'vapriikki', icon: '🎮', name: '바프리키 박물관 센터 & 우편박물관', category: '문화', desc: '직접 해 보는 핀란드 게임 박물관 등 여러 박물관이 한 건물에',
        tip: '우편박물관 100주년 전시 \'피쿠 카코넨 우편\' 1/15 개막 (런던에서 돌아온 뒤 1/19부터 보기 좋음)', map: 'Museokeskus Vapriikki', coords: [61.50298, 23.76015] },
    { id: 'werstas', icon: '⚙️', name: '베르스타스 노동 박물관 (Werstas)', category: '문화', desc: '핀레이슨 지구 안, 상시 무료 입장',
        tip: '가볍게 들르기 좋음', map: 'Työväenmuseo Werstas', coords: [61.50149, 23.75932] },
    { id: 'milavida', icon: '🏰', name: '밀라비다 박물관 (Milavida)', category: '문화', desc: '내시 공원 안 성 같은 저택 박물관',
        tip: '화~일 11~18 (월 휴관), 성인 €10 · 학생 €6, 금요일 15~18시는 무료, 뮤지엄 카드 가능', warn: '1/1 휴관', map: 'Museo Milavida', coords: [61.50404, 23.75249] },
    { id: 'nootti', icon: '🕊️', name: '노오티 박물관 (Nootti)', category: '문화', desc: '옛 레닌 박물관 자리의 핀란드-러시아 관계 박물관',
        tip: '화~일 11~17 (월 휴관), 성인 약 €10, 뮤지엄 카드 가능 (Hämeenpuisto 28)', map: 'Nootti Hämeenpuisto 28 Tampere', coords: [61.49569, 23.7518] },
    { id: 'spy', icon: '🕵️', name: '스파이 박물관 (Vakoilumuseo)', category: '문화', desc: '핀레이슨 지구 옆 독특한 테마 박물관 (Satakunnankatu 18)',
        warn: '1/1 휴관일 수 있음',
        tip: '매일 12~18시, 성인 €11 · 학생 €8 (2026년 기준), 뮤지엄 카드 가능', map: 'Vakoilumuseo Tampere', coords: [61.5011, 23.76102] },
    { id: 'artmuseum', icon: '🖼️', name: '탐페레 미술관 (핀레이슨 임시 전시장)', category: '문화', desc: '본관 공사 중이라 핀레이슨 Kutomosalit 3층에서 전시',
        tip: '올해의 젊은 예술가전 (Roope Itälinna), 화~일 10:00~18:00, 성인 €10 · 할인 €5',
        warn: '전시는 1/10(일)까지', map: 'Finlaysoninkuja 9 Tampere', coords: [61.50222, 23.76003] },
    { id: 'sarahilden', icon: '🎨', name: '사라 힐덴 미술관', category: '문화', desc: '섀르캔니에미 옆 현대 미술관',
        tip: 'Martha Diamond 전시 (유럽 첫 개인전), 화~일 10~18 (1/6도 정상 운영), 성인 €18',
        warn: '1/14(목)까지만 가능 (런던 다녀온 뒤 1/18~2/12는 휴관)', map: 'Sara Hildénin taidemuseo', coords: [61.50515, 23.74053] },

    // 🧖 사우나
    { id: 'rajaportti', icon: '🔥', name: '라야포르티 사우나 (Rajaportti)', category: '사우나', desc: '1906년부터 이어진 핀란드 최고령 공공 사우나 (피스팔라)',
        tip: '장작 사우나, 월·수 16~22 (€8) · 금·토 14~22 (€12)', map: 'Rajaportin sauna', coords: [61.50211, 23.71975] },
    { id: 'kaupinoja', icon: '🧊', name: '카우피노야 사우나 (Kaupinoja)', category: '사우나', desc: '겨울 수영으로 유명한 호숫가 전통 사우나',
        tip: '뜨거운 증기로 유명, 오후~저녁에 열고 약 €10~12 (시간은 자료마다 달라 확인 필요)', warn: '매월 둘째 화요일 휴무 (1/12)', map: 'Kaupinojan sauna', coords: [61.51524, 23.80446] },
    { id: 'kuuma', icon: '🍽️', name: '사우나 레스토랑 쿠마 (Kuuma)', category: '사우나', desc: '도심 호숫가의 현대식 사우나 & 식당',
        tip: '장작 사우나와 훈연 사우나, 아침 사우나도 있음, 온라인 예약은 30일 전부터', map: 'Saunaravintola Kuuma', coords: [61.49416, 23.76022] },
    { id: 'tahmela', icon: '🏡', name: '타흐멜라 빌라 사우나', category: '사우나', desc: '호숫가 목조 빌라 분위기의 사우나',
        tip: '겨울: 화 15~20 · 목 15~18 (18~20시는 여성 전용) · 일 14~20, €8 (일 €12), 수영복 필수, 얼음 구멍 있음', warn: '요일·시간은 가기 전에 확인', map: 'Tahmelan Huvila', coords: [61.49713, 23.70995] },
    { id: 'mansen', icon: '⛺', name: 'Public Sauna Tampere (만센 사우나)', category: '사우나', desc: '에텔래푸이스토 공원의 텐트 사우나 4개 + 컨테이너 사우나 (2026년 11월 개장)',
        tip: '화~금 15~20:30 · 토·일 12~20:30 (월 휴무), 성인 €10.90 · 학생 €8.90', warn: '1/3까지는 단체 대관만, 일반 입장은 1/5(화)부터', map: 'Mansen sauna Eteläpuisto Tampere', coords: [61.49028, 23.75283] },

    // ☕ 카페: 분위기 좋은 카페 · 베이커리
    { id: 'munkkikahvila', icon: '🍩', name: '퓌닉키 도넛 카페 (Pyynikin Munkkikahvila)', category: '카페', desc: '퓌닉키 전망타워 1층, 갓 튀긴 도넛(munkki)',
        tip: '매일 9~20시, 마켓홀에도 지점', map: 'Pyynikin Munkkikahvila', coords: [61.49632, 23.73222] },
    { id: 'puusti', icon: '🥐', name: '베이커리 카페 푸스티 (Puusti)', category: '카페', desc: '탐페레 홀 · 소르사푸이스토 맞은편 수제 시나몬롤 가게',
        tip: '화~금 8~18 · 토 10~17, 무민 박물관 가는 날 같이 (Yliopistonkatu 50)', map: 'Bakery Cafe Puusti Tampere', coords: [61.49665, 23.7794] },
    { id: 'cakehouse', icon: '🍰', name: '케이크 하우스 카페', category: '카페', desc: '중앙 광장의 케이크 카페, 케이크 뷔페와 와플',
        tip: '월~금 10~19 · 토 11~19 · 일 11~17, 비건 케이크도 있음', map: 'Cake House Café Tampere', coords: [61.49738, 23.76198] },
    { id: 'marco', icon: '🥐', name: '불랑제리 마르코 (Boulangerie Marco)', category: '카페', desc: '툴린토리의 파리풍 베이커리, 크루아상 맛집',
        tip: '월~금 9~18 · 토 9~16, 점심(생파스타) 11~15', map: 'Boulangerie Marco Tullintori', coords: [61.49693, 23.77698] },
    { id: 'amurinhelmi', icon: '☕', name: '카페 아무린 헬미 (Amurin Helmi)', category: '카페', desc: '아무리 박물관 거리 안의 레트로 카페',
        tip: '겨울에도 영업, 월~금 7~17 · 주말 8~17 (1/1 쉼)', map: 'Cafe Amurin Helmi', coords: [61.49932, 23.74301] },
    { id: 'mimosa', icon: '🌼', name: '타이데카흐빌라 미모사 (Mimosa)', category: '카페', desc: '100% 비건 카페, 케이크와 토요일 브런치',
        tip: '평일 10~18시 (주말은 확인 필요)', map: 'Taidekahvila Mimosa Tampere', coords: [61.49883, 23.78448] },
    { id: 'asema', icon: '🚉', name: '아세만 카흐빌라 (Aseman Kahvila)', category: '카페', desc: '탐페레 기차역 안의 아늑한 카페', map: 'Aseman Kahvila Tampere', coords: [61.49778, 23.77313] },
    { id: 'aira', icon: '🍳', name: '아이라 (Aira)', category: '카페', desc: '중심가의 유럽풍 카페, 브런치와 점심',
        tip: '월~금 7~21 · 토 9~21 · 일 10~19, 주말엔 브런치 뷔페 (Hämeenkatu 14)', map: 'Pyymäen Aira Tampere', coords: [61.49828, 23.76594] },
    { id: 'kartano', icon: '🏛️', name: '카페 카르타노 (Café Kartano)', category: '카페', desc: '히에단란타 리엘라흐티 저택 1층의 빈티지 카페',
        tip: '저택은 카페 영업시간에만 열림', map: 'Cafe Kartano Lielahti Tampere', coords: [61.51611, 23.68641] }
];
