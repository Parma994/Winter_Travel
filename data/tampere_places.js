// data/tampere_places.js - 일상 탭 '＋ 일정 추가'에서 고르는 탐페레 장소 추천 목록
// 여기에 장소를 추가하면 일정 추가 팝업의 목록에 자동으로 나타남 (category별로 묶여서 보임)
//   id: 영문 이름표 (겹치면 안 됨, 방문 횟수를 세는 기준이라 한 번 정하면 바꾸지 않기)
//   icon: 이모지 / name: 장소 이름 / category: 묶음 이름 (예: '카페', '맛집', '관광', '사우나')
//   desc: 짧은 설명 (선택) / map: Google 지도 검색어 (선택, "지도 ↗" 링크)
//   coords: [위도, 경도] (선택, 넣으면 일정 아래 작은 지도에 핀으로 표시)
// 지난 날짜 일정에 들어간 장소는 'n회 방문'으로 표시됨
// 아래는 형식을 보여 주는 예시예요. 자유롭게 고치거나 지우세요.

const TAMPERE_PLACES = [
    { id: 'pyynikki', icon: '🍩', name: '피니키 전망대', category: '카페', desc: '전망대 카페의 도넛(munkki)이 유명', map: 'Pyynikin näkötorni' },
    { id: 'kauppahalli', icon: '🥐', name: '탐페레 마켓홀 (Kauppahalli)', category: '맛집', desc: '실내 시장, 간단한 점심이나 장보기', map: 'Tampereen kauppahalli' },
    { id: 'moomin', icon: '🧸', name: '무민 박물관', category: '관광', desc: '탐페레 홀 안의 무민 원화·모형 전시', map: 'Muumimuseo Tampere' },
    { id: 'cathedral', icon: '⛪', name: '탐페레 대성당', category: '관광', desc: '휴고 심베리의 벽화로 유명한 성당', map: 'Tampereen tuomiokirkko' },
    { id: 'sarkanniemi', icon: '🗼', name: '나시넬라 전망탑 (Särkänniemi)', category: '관광', desc: '도시와 호수 전망 (놀이공원은 겨울에 대부분 쉼)', map: 'Näsinneula' },
    { id: 'rauhaniemi', icon: '🧖', name: '라우하니에미 사우나', category: '사우나', desc: '호숫가 공공 사우나, 얼음 수영 체험', map: 'Rauhaniemen kansankylpylä' }
];
