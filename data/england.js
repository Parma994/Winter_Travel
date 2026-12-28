// data/england.js - 런던 탭 (2주차 주말, 3박 4일 + 토트넘 직관) 일정 데이터
// 형식은 data/helsinki.js와 같음 (tone, places, stay 설명은 그 파일 맨 위 참고)
// stayAfter: 숙소 카드를 그 시각 일정 바로 밑에 붙임 (없으면 그날 일정 맨 아래)
// flight: 그날 탭 맨 아래에 붙일 항공편 바우처 (ENGLAND_FLIGHTS 중 하나)
// 시각은 모두 그 나라 현지 시각: 핀란드(헬싱키) = 영국(런던) + 2시간
// stay.mapId는 지도마다 달라야 함 (헬싱키 'map-helsinki', 스톡홀름 'map-turku-port', 'map-stockholm-port')
// 영업시간은 2026년 말 기준 검색 정보라 출발 전 공식 사이트에서 한 번 더 확인

// 런던 왕복 항공편 바우처 (라이언에어, 형식은 data/flights.js와 같음 → Day 1, Day 4 탭 맨 아래에 표시)
// 아래 일정의 비행기 시각/편명도 여기서 가져오므로, 바뀌면 여기만 고치면 됨
const ENGLAND_FLIGHTS = [
    {
        badge: '런던행', tone: 'blue',
        legs: [
            {
                flightNo: 'FR2345', duration: '3h 10m',
                from: { code: 'HEL', city: '헬싱키', time: '23:40', date: '2027-01-15' },
                to:   { code: 'STN', city: '런던 스탠스테드', time: '00:50', date: '2027-01-16' }
            }
        ]
    },
    {
        badge: '헬싱키행', tone: 'red',
        legs: [
            {
                flightNo: 'FR2344', duration: '2h 50m',
                from: { code: 'STN', city: '런던 스탠스테드', time: '15:00', date: '2027-01-18' },
                to:   { code: 'HEL', city: '헬싱키', time: '19:50', date: '2027-01-18' }
            }
        ]
    }
];
const LONDON_OUT = ENGLAND_FLIGHTS[0].legs[0]; // 헬싱키 → 런던
const LONDON_BACK = ENGLAND_FLIGHTS[1].legs[0]; // 런던 → 헬싱키

const ENGLAND_DAYS = [
    {
        day: 1,
        title: '1월 15일 (금) : 탐페레 ➔ 헬싱키 공항 ➔ 런던',
        items: [
            { time: '19:00', leave: true, tone: 'blue', title: '탐페레 ➔ 헬싱키 공항 기차 🚄', desc: '공항까지 바로 가는 열차는 없어 티쿠릴라(Tikkurila)에서 공항행 통근열차(I 또는 P)로 환승, 약 2시간. 예약 후 시각 수정' },
            { time: '21:40', tone: 'gray', title: '헬싱키 공항 도착', desc: '라이언에어는 온라인 체크인 필수 (탑승권은 앱에). 무료 가방은 좌석 밑에 들어가는 40×30×20cm 하나뿐이니 크기 확인' },
            { time: LONDON_OUT.from.time, tone: 'blue', title: `런던행 출발 ✈️ ${LONDON_OUT.flightNo}`, desc: '헬싱키 반타 → 런던 스탠스테드, 약 3시간 10분 (도착은 영국 시각)' }
        ],
        flight: ENGLAND_FLIGHTS[0] // 출발 일정 바로 밑에 바우처
    },
    {
        day: 2,
        title: '1월 16일 (토) : 런던 도착 & 시내',
        items: [
            { time: LONDON_OUT.to.time, tone: 'blue', title: '런던 스탠스테드 도착 🇬🇧', desc: '영국 시각 (핀란드보다 2시간 느림). 입국 심사 후 시내로' },
            { time: '01:35', tone: 'blue', title: '공항 ➔ 웸블리 심야 이동 🚌', desc: 'National Express A6 공항버스로 핀칠리 로드(Finchley Road)까지 → 주빌리선 나이트 튜브로 웸블리 파크역 (버스 예매 완료)' },
            { time: '03:00', tone: 'gray', title: '숙소 도착 및 휴식', desc: '새벽 도착이라 숙소에 늦은 체크인을 미리 알려 두기' },
            { time: '09:30', tone: 'gray', title: '기상 및 아침 식사', desc: '새벽 3시에 잤으니 조금 늦게 시작. 숙소 근처 혹은 시내에서 아침 식사 후 이동' },
            { time: '10:30', tone: 'green', title: '웨스트민스터 ➔ 버킹엄 ➔ 피카딜리', desc: '오전 핵심 랜드마크 돌아보기. 근위병 교대를 하는 날이면 11시에 버킹엄 궁전 앞에 있도록 순서 조정',
                places: [
                    { name: '빅벤 (Big Ben)', desc: '런던의 대표 랜드마크. 국회의사당의 시계탑으로, 2022년에 보수 공사를 마쳐 전체가 다 보인다', map: 'Big Ben', coords: [51.5007, -0.1246] },
                    { name: '국회의사당 (Houses of Parliament)', desc: '영국 의회가 열리는 곳. 빅벤과 함께 런던의 상징적인 건물', map: 'Houses of Parliament', coords: [51.4995, -0.1248] },
                    { name: '런던 아이 (London Eye)', desc: '템스강변의 대관람차. 웨스트민스터 다리에서 사진 찍는 정도로 즐기기', map: 'London Eye', coords: [51.5033, -0.1196] },
                    { name: '웨스트민스터 사원 (Westminster Abbey)', desc: '영국 왕실의 대관식이 열리는 교회. 토요일은 관광 입장이 가능하니 들어가 볼지 결정 (시간·요금은 공식 사이트 확인)', map: 'Westminster Abbey', coords: [51.4993, -0.1273] },
                    { name: '세인트 제임스 파크 (St. James\'s Park)', desc: '웨스트민스터와 버킹엄 궁전 사이의 공원. 펠리컨이 사는 호수로 유명. 공원을 가로질러 궁전으로', map: 'St. James\'s Park', coords: [51.5020, -0.1340] },
                    { name: '버킹엄 궁전 (Buckingham Palace)', desc: '영국 왕실의 공식 거주지. 근위병 교대는 겨울엔 날짜마다 달라서 근위대(Household Division) 공식 달력으로 확인', map: 'Buckingham Palace', coords: [51.5014, -0.1419] },
                    { name: '피카딜리 서커스 (Piccadilly Circus)', desc: '런던의 번화가. 대형 전광판과 분수(에로스 동상)로 유명. 여기서부터는 소매치기 주의', map: 'Piccadilly Circus', coords: [51.5101, -0.1340] },
                    { name: '레스터 스퀘어 (Leicester Square)', desc: '영화관과 극장이 모여 있는 곳. 바로 옆에 차이나타운', map: 'Leicester Square', coords: [51.5110, -0.1281] }
                ]
            },
            { time: '13:00', tone: 'gray', title: '점심 식사', desc: '런던 시내에서 간단히 점심 식사와 카페 방문 후 휴식' },
            { time: '14:00', tone: 'green', title: '문구점·서점 투어', desc: '코벤트 가든 문구점 두 곳 → 베이커 스트리트 → 메릴본 순서. 토요일이라 가게들이 저녁까지 열어 여유 있음',
                places: [
                    { name: '추징 키핑 (Choosing Keeping)', desc: '엽서, 잉크, 고급 문구로 유명한 문구점. 월~토 10:30~18:00 (21 Tower Street)', map: 'Choosing Keeping London', coords: [51.5137, -0.1277] },
                    { name: '런던 그래픽 센터 (London Graphic Centre)', desc: '미술·디자인 재료 전문점. 프라이탁 가방도 판매하고 학생증이 있으면 일부 브랜드 할인. 월~토 9:30~19:00 (16-18 Shelton Street)', map: 'London Graphic Centre', coords: [51.5142, -0.1255] },
                    { name: '셜록 홈즈 박물관 (Sherlock Holmes Museum)', desc: '베이커 스트리트 221B에 위치한 셜록 홈즈 박물관. 기념품도 많으니 참고. 보고 나서 메릴본 하이 스트리트 쪽으로 걸어서 이동(약 10분)', map: 'Sherlock Holmes Museum', coords: [51.5237, -0.1585] },
                    { name: '돈트 북스 메릴본 본점 (Daunt Books Marylebone)', desc: '나라별로 책을 정리한 여행 서점. 오래된 목조 인테리어가 유명. 월~토 9:00~19:30 (83 Marylebone High Street)', map: 'Daunt Books Marylebone', coords: [51.5204, -0.1520] }
                ]
            },
            { time: '18:00', tone: 'gray', title: '저녁 식사', desc: '메릴본 거리에서 저녁 식사. 생일 기념 여행인 만큼 특별한 메뉴를 즐기기.' },
            { time: '19:00', tone: 'blue', title: '숙소로 복귀', desc: '베이커 스트리트역에서 메트로폴리탄선(약 15분)이나 주빌리선(약 20분)으로 웸블리 파크역까지. 여유가 되면 숙소 앞 디자이너 아울렛 구경' }
        ],
        stayAfter: '03:00',
        stay: {
            badge: '1.16 (토) ~ 1.18 (월) 3박',
            name: '프리미어 인 런던 웸블리 스타디움 (Premier Inn London Wembley Stadium)',
            shortName: '프리미어 인 웸블리 스타디움',
            flag: '🏨',
            mapId: 'map-london',
            coords: [51.5557, -0.2842], // 1 Wembley Park Boulevard, HA9 0GG
            notes: [
                '1 Wembley Park Boulevard, London HA9 0GG',
                '가까운 역: 웸블리 파크(Wembley Park, 주빌리선·메트로폴리탄선)',
                '1.16 새벽 3시쯤 도착 예정'
            ],
            mapUrl: 'https://maps.google.com/?q=Premier+Inn+London+Wembley+Stadium'
        }
    },
    {
        day: 3,
        title: '1월 17일 (일) : 토트넘 직관',
        items: [
            { time: '09:00', tone: 'gray', title: '기상 및 이동', desc: '전날 많이 돌아다녔으니 휴식 및 근처 카페에서 브런치' },
            { time: '10:00', tone: 'green', title: '경기장 이동 전 간단 투어', desc: '웸블리 파크에서 주빌리선으로 런던 브리지역까지 한 번에 (약 30분). 경기장 가는 길에 산책 겸 나머지 투어. 여유가 된다면 여기서 간식 정도로 점심 해결',
                places: [
                    { name: '버러 마켓', desc: '런던 브리지 근처의 먹거리 시장. 일요일은 10:00~16:00', map: 'Borough Market', coords: [51.5055, -0.0905] },
                    { name: '타워 브리지 (Tower Bridge)', desc: '런던의 상징적인 다리. 브리지 전시관도 있음', map: 'Tower Bridge', coords: [51.5055, -0.0753] },
                    { name: '런던 타워 (Tower of London)', desc: '런던의 역사적인 성. 왕실 보석 전시관도 있음. 안까지 보려면 2~3시간이 필요해 이번 동선에선 외관 위주 (겨울 일요일 10:00~16:30)', map: 'Tower of London', coords: [51.5081, -0.0760] },
                    { name: '리든홀 마켓', desc: '빅토리아 시대 아케이드 시장(해리 포터 촬영지). 통로와 건물은 늘 열려 있지만 일요일엔 가게가 대부분 닫음', map: 'Leadenhall Market', coords: [51.5127, -0.0835] }
                ]
            },
            { time: '13:30', tone: 'blue', title: '경기장으로 이동 🚇', desc: '리든홀 마켓에서 리버풀 스트리트역까지 걸어서 5분 → 위버선(오버그라운드)으로 화이트 하트 레인역, 약 25분. 일요일이라 열차 간격이 길 수 있어 여유 있게 출발. 역에서 경기장까지 걸어서 5분' },
            { time: '16:30', tone: 'green', title: '토트넘 vs 리즈 유나이티드 ⚽', desc: '프리미어리그 홈경기 직관 (1월 17일 16:30 킥오프 확정). 경기 전 공식 스토어도 들러 보기',
                places: [
                    { name: '토트넘 홋스퍼 스타디움 (Tottenham Hotspur Stadium)', desc: '토트넘의 홈구장. 가까운 역은 화이트 하트 레인(바로 앞) / 토트넘 헤일', map: 'Tottenham Hotspur Stadium', coords: [51.6043, -0.0664] }
                ] },
            { time: '18:30', tone: 'gray', title: '경기 후 1시간 정도 분위기와 스타디움 즐기기', desc: '혼잡 회피 겸 서둘러 나가지 않고 공식 스토어 등을 구경하다 출발' },
            { time: '19:30', tone: 'gray', title: '저녁 식사 후 숙소로', desc: '경기장 근처 식당에서 간단히 식사 후 숙소로 이동 (약 1시간)' }
        ]
    },
    {
        day: 4,
        title: '1월 18일 (월) : 런던 ➔ 헬싱키 ➔ 탐페레',
        items: [
            { time: '09:00', tone: 'gray', title: '기상 및 체크아웃', desc: '체크아웃 후 주빌리선으로 핀칠리 로드역까지 (약 10분)' },
            { time: '09:30', tone: 'green', title: '핀칠리 로드 근처 탐방', desc: '핀칠리 로드 주변의 카페나 상점에서 아침 식사 및 간단한 쇼핑',
                places: [
                    { name: '가든 브렉퍼스트 카페 (Garden Breakfast Cafe)', desc: '뒷마당 정원이 있는 영국식 아침 식사 카페. 생일인 만큼 푸짐하게 먹기 (3 Goldhurst Terrace, 핀칠리 로드에서 한 블록)', map: 'Garden Breakfast Cafe Goldhurst Terrace', coords: [51.5446, -0.1806] },
                    { name: 'O2 센터 (O2 Centre)', desc: '핀칠리 로드역 바로 옆 쇼핑몰. 다양한 상점과 식당이 있음', map: 'O2 Centre Finchley Road', coords: [51.5490, -0.1829] }
                ]
            },
            { time: '11:47', tone: 'blue', title: '핀칠리 로드 ➔ 런던 스탠스테드 공항 🚌', desc: 'National Express A6 공항버스, 약 1시간 30분 (예매 완료, 시내 교통에 따라 더 걸릴 수 있음)' },
            { time: '13:20', tone: 'gray', title: '런던 스탠스테드 공항 도착', desc: '라이언에어 탑승권 확인. 남은 파운드는 공항에서 정리' },
            { time: LONDON_BACK.from.time, tone: 'blue', title: `헬싱키행 출발 ✈️ ${LONDON_BACK.flightNo}`, desc: '런던 스탠스테드 → 헬싱키 반타, 약 2시간 50분 (도착은 핀란드 시각)' },
            { time: LONDON_BACK.to.time, tone: 'blue', title: '헬싱키 공항 도착 🇫🇮', desc: '핀란드 시각. 부친 짐이 없으니 바로 공항역으로' },
            { time: '20:30', tone: 'blue', title: '헬싱키 공항 ➔ 탐페레 기차 🚄', desc: '공항역에서 통근열차(I 또는 P)로 티쿠릴라 → 장거리 열차로 탐페레, 약 2시간. 예약 후 시각 수정' },
            { time: '22:30', home: '예상 시각', tone: 'blue', title: '탐페레 복귀 🏠', desc: '기차 약 2시간 기준 예상 시각. 기차 예약 후 수정' }
        ],
        flight: ENGLAND_FLIGHTS[1] // 출발 일정 바로 밑에 바우처
    }
];
