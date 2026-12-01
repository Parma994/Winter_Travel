// data/lapland.js - 북극권 탭 (로바니에미 + 트롬쇠, 2박 3일) 일정 데이터
// 형식은 data/helsinki.js와 같음 (tone, places, stay 설명은 그 파일 맨 위 참고)
// stayAfter: 숙소 카드를 그 시각 일정 바로 밑에 붙임 / flight: 그날 탭 맨 아래에 붙일 항공편 바우처
// 시각은 모두 그 나라 현지 시각: 핀란드 = 노르웨이 + 1시간
// stay.mapId는 지도마다 달라야 함 (헬싱키 'map-helsinki', 스톡홀름 'map-turku-port' 'map-stockholm-port', 런던 'map-london')
// '미정'인 시각과 장소는 정해지면 바꿔 주세요

// 항공편 바우처 (형식은 data/flights.js와 같음 → Day 2, Day 3 탭 맨 아래에 표시)
// 편명(flightNo)은 예약 확인서를 보고 바꿔 주세요. 아래 일정의 비행기 시각도 여기서 가져옴
const LAPLAND_FLIGHTS = [
    {
        badge: '트롬쇠행', tone: 'blue',
        legs: [
            {
                flightNo: 'AY541', duration: '1h 10m',
                from: { code: 'RVN', city: '로바니에미', time: '09:25', date: '2027-01-26' },
                to:   { code: 'TOS', city: '트롬쇠', time: '09:35', date: '2027-01-26' }
            }
        ]
    },
    {
        badge: '헬싱키행', tone: 'red',
        legs: [
            {
                flightNo: 'DY1196', duration: '1h 50m',
                from: { code: 'TOS', city: '트롬쇠', time: '13:30', date: '2027-01-27' },
                to:   { code: 'HEL', city: '헬싱키', time: '16:20', date: '2027-01-27' }
            }
        ]
    }
];
const TROMSO_IN = LAPLAND_FLIGHTS[0].legs[0];  // 로바니에미 → 트롬쇠
const TROMSO_OUT = LAPLAND_FLIGHTS[1].legs[0]; // 트롬쇠 → 헬싱키

const LAPLAND_DAYS = [
    {
        day: 1,
        title: '1월 25일 (월) : 탐페레 ➔ 로바니에미',
        items: [
            { time: '02:37', tone: 'blue', title: '탐페레 ➔ 로바니에미 야간 기차 🚄', desc: '1월 24일(일) 밤에 탐페레역으로. 침대칸에서 자고 아침에 도착 (약 8시간 20분, 예약 완료)' },
            { time: '10:58', tone: 'blue', title: '로바니에미 도착 🎅', desc: '역에서 숙소까지 이동 방법은 정해지면 수정' },
            { time: '15:00', tone: 'gray', title: '숙소 체크인', desc: '에어비앤비 체크인 시각 확인. 그 전이면 짐 맡길 방법 문의' },
            { time: '미정', tone: 'green', title: '산타클로스 마을 🎅', desc: '정해지면 시각 수정',
                places: [
                    { name: '산타클로스 마을 (Santa Claus Village)', desc: '북극선(Arctic Circle) 위에 있는 산타 마을. 시내에서 버스로 약 20분', map: 'Santa Claus Village Rovaniemi', coords: [66.5436, 25.8473] }
                ] },
            { time: '미정', tone: 'green', title: '오로라 보기 🌌', desc: '맑은 밤에 시내 불빛을 벗어나야 잘 보임. 당일 날씨와 오로라 예보 확인' }
        ],
        stayAfter: '15:00',
        stay: {
            badge: '1.25 (월) ~ 1.26 (화) 1박',
            name: '로바니에미 에어비앤비',
            shortName: '로바니에미 숙소',
            flag: '🎅',
            mapId: 'map-rovaniemi',
            coords: [66.5228, 25.7918], // 사아렌퀼래(Saarenkylä) 동네 대략 위치, 정확한 핀은 숫자만 바꾸기
            notes: [
                'Rantapolku 5 B 7, 96900 Rovaniemi (사아렌퀼래, 강 건너 동쪽 동네)',
                '체크인 방법과 시각은 예약 앱에서 확인'
            ],
            mapUrl: 'https://maps.google.com/?q=Rantapolku+5,+96900+Rovaniemi'
        }
    },
    {
        day: 2,
        title: '1월 26일 (화) : 로바니에미 ➔ 트롬쇠',
        items: [
            { time: '07:45', tone: 'gray', title: '체크아웃 후 로바니에미 공항으로', desc: '공항은 시내에서 차로 약 15분. 버스·택시 정해지면 수정' },
            { time: TROMSO_IN.from.time, tone: 'blue', title: '트롬쇠행 출발 ✈️', desc: '로바니에미 → 트롬쇠, 약 1시간 10분 (도착은 노르웨이 시각)' },
            { time: TROMSO_IN.to.time, tone: 'blue', title: '트롬쇠 도착 🇳🇴', desc: '노르웨이 시각 (핀란드보다 1시간 느림). 공항에서 숙소까지 이동 방법은 정해지면 수정' },
            { time: '15:00', tone: 'gray', title: '숙소 체크인', desc: '에어비앤비 체크인 시각 확인' },
            { time: '미정', tone: 'green', title: '트롬쇠 시내', desc: '정해지면 장소(places)를 추가' },
            { time: '미정', tone: 'green', title: '오로라 투어 🌌', desc: '투어 예약 후 시각 수정' }
        ],
        stayAfter: '15:00',
        stay: {
            badge: '1.26 (화) ~ 1.27 (수) 1박',
            name: '트롬쇠 에어비앤비',
            shortName: '트롬쇠 숙소',
            flag: '🇳🇴',
            mapId: 'map-tromso',
            coords: [69.6723, 19.0484], // 토마스요르(Tomasjord) 동네 대략 위치, 정확한 핀은 숫자만 바꾸기
            notes: [
                'Planetvegen 589, 9024 Tromsø (토마스요르, 다리 건너 본토 쪽 동네)',
                '체크인 방법과 시각은 예약 앱에서 확인'
            ],
            mapUrl: 'https://maps.google.com/?q=Planetvegen,+9024+Troms%C3%B8'
        },
        flight: LAPLAND_FLIGHTS[0] // 그날 탭 맨 아래에 트롬쇠행 바우처
    },
    {
        day: 3,
        title: '1월 27일 (수) : 트롬쇠 ➔ 헬싱키 ➔ 탐페레',
        items: [
            { time: '미정', tone: 'gray', title: '체크아웃 및 오전 일정', desc: '정해지면 수정' },
            { time: '11:30', tone: 'gray', title: '트롬쇠 공항 도착', desc: '출발 2시간 전. 숙소에서 공항까지 이동 방법은 정해지면 수정' },
            { time: TROMSO_OUT.from.time, tone: 'blue', title: '헬싱키행 출발 ✈️', desc: '트롬쇠 → 헬싱키, 약 1시간 50분 (도착은 핀란드 시각)' },
            { time: TROMSO_OUT.to.time, tone: 'blue', title: '헬싱키 공항 도착 🇫🇮', desc: '핀란드 시각' },
            { time: '17:00', tone: 'blue', title: '헬싱키 공항 ➔ 탐페레 기차 🏠', desc: '공항역에서 통근열차(I 또는 P)로 티쿠릴라 → 장거리 열차로 탐페레, 약 2시간. 예약 후 시각 수정' }
        ],
        flight: LAPLAND_FLIGHTS[1] // 그날 탭 맨 아래에 헬싱키행 바우처
    }
];
