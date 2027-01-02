// data/weather.js - 메인 탭 날씨 카드가 따라다닐 도시 (그날 있는 도시의 날씨와 현지 시각을 보여 줌)

// offset: 그 도시의 겨울 시차 / timeZone: 날씨와 현지 시각 표시용
// auroraKp: 하늘이 맑고 북쪽이 트였을 때 오로라를 볼 만해지는 KP (SpaceWeatherLive 도시별 표, 탐페레·투르쿠·코펜하겐은 표의 가까운 도시들로 어림)
//           없는 도시는 오로라를 볼 수 없는 곳
const WEATHER_CITIES = {
    helsinki:   { name: '헬싱키',     lat: 60.1699, lon: 24.9384, timeZone: 'Europe/Helsinki',   offset: '+02:00', auroraKp: 4 },
    tampere:    { name: '탐페레',     lat: 61.4978, lon: 23.7610, timeZone: 'Europe/Helsinki',   offset: '+02:00', auroraKp: 3 },
    turku:      { name: '투르쿠',     lat: 60.4518, lon: 22.2666, timeZone: 'Europe/Helsinki',   offset: '+02:00', auroraKp: 4 },
    stockholm:  { name: '스톡홀름',   lat: 59.3293, lon: 18.0686, timeZone: 'Europe/Stockholm',  offset: '+01:00', auroraKp: 4 },
    london:     { name: '런던',       lat: 51.5072, lon: -0.1276, timeZone: 'Europe/London',     offset: '+00:00', auroraKp: 7 },
    rovaniemi:  { name: '로바니에미', lat: 66.5039, lon: 25.7294, timeZone: 'Europe/Helsinki',   offset: '+02:00', auroraKp: 1 },
    tromso:     { name: '트롬쇠',     lat: 69.6492, lon: 18.9553, timeZone: 'Europe/Oslo',       offset: '+01:00', auroraKp: 0 },
    copenhagen: { name: '코펜하겐',   lat: 55.6761, lon: 12.5683, timeZone: 'Europe/Copenhagen', offset: '+01:00', auroraKp: 6 },
    incheon:    { name: '인천',       lat: 37.4563, lon: 126.7052, timeZone: 'Asia/Seoul',       offset: '+09:00' }
};

// from: 그 도시 날씨로 바뀌는 시각 (그 도시의 현지 시각) → 다음 줄의 시각까지 그 도시로 봄
// 이동 시각이 바뀌면 여기도 고쳐 주세요
const WEATHER_STAYS = [
    { from: '2026-12-01T00:00', city: 'tampere' },   // 출국 전에는 탐페레
    { from: '2027-01-01T10:35', city: 'helsinki' },
    { from: '2027-01-03T15:00', city: 'tampere' },
    { from: '2027-01-06T20:10', city: 'turku' },      // 야간 페리 타는 날
    { from: '2027-01-07T00:00', city: 'stockholm' },
    { from: '2027-01-07T21:00', city: 'turku' },      // 돌아오는 야간 페리
    { from: '2027-01-08T15:47', city: 'tampere' },
    { from: '2027-01-15T21:40', city: 'london' },     // 런던행 비행기가 뜨는 시각
    { from: '2027-01-18T19:50', city: 'tampere' },    // 헬싱키 공항 도착
    { from: '2027-01-25T02:37', city: 'rovaniemi' },
    { from: '2027-01-26T09:35', city: 'tromso' },
    { from: '2027-01-27T16:20', city: 'tampere' },    // 헬싱키 공항 도착
    { from: '2027-02-01T16:55', city: 'copenhagen' },
    { from: '2027-02-02T17:45', city: 'incheon' }
].map(stay => ({ ...stay, start: Date.parse(stay.from + WEATHER_CITIES[stay.city].offset) }));

// 그 시각(ms)에 있는 도시
const cityAt = (ms) => (WEATHER_STAYS.findLast(stay => stay.start <= ms) || WEATHER_STAYS[0]).city;

// 그날 낮(현지 10시~21시)에 1시간 이상 머무는 도시들 (이동하는 날은 두 곳)
function citiesOn(dateKey) {
    const cities = WEATHER_STAYS.filter((stay, i) => {
        const { offset } = WEATHER_CITIES[stay.city];
        const end = i + 1 < WEATHER_STAYS.length ? WEATHER_STAYS[i + 1].start : Infinity;
        const overlap = Math.min(end, Date.parse(`${dateKey}T21:00${offset}`)) - Math.max(stay.start, Date.parse(`${dateKey}T10:00${offset}`));
        return overlap >= 3600000;
    }).map(stay => stay.city);
    return [...new Set(cities)];
}
