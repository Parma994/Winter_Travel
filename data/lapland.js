// data/lapland.js - 북극권 탭 (로바니에미 + 트롬쇠, 2박 3일) 일정 데이터
// 형식은 data/helsinki.js와 같음 (tone, places, stay 설명은 그 파일 맨 위 참고)
// stayAfter: 숙소 카드를 그 시각 일정 바로 밑에 붙임 (일정 시각과 똑같이 적어야 함) / flight: 항공편 바우처 → 출발 시각과 같은 일정 바로 밑에 붙음
// 시각은 모두 그 나라 현지 시각: 핀란드 = 노르웨이 + 1시간
// stay.mapId는 지도마다 달라야 함 (헬싱키 'map-helsinki', 스톡홀름 'map-turku-port' 'map-stockholm-port', 런던 'map-london')
// '미정'인 시각과 장소는 정해지면 바꿔 주세요

// 항공편 바우처 (형식은 data/flights.js와 같음 → Day 2, Day 3 출발 일정 밑에 표시)
// 아래 일정의 비행기 시각도 여기서 가져옴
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
            { time: '02:37', leave: true, tone: 'blue', title: '탐페레 ➔ 로바니에미 야간 기차 🚄', desc: '1월 24일(일) 밤에 탐페레역으로. 침대칸에서 자고 아침에 도착 (약 8시간 20분, 예약 완료)' },
            { time: '10:58', tone: 'blue', title: '로바니에미 도착 🎅', desc: '역에서 잠시 시내로 이동.' },
            { time: '11:30', tone: 'gray', title: '시내 탐방하다가 맥도날드에서 점심', desc: '세계 최북단에 위치했던 맥도날드에서 점심을 먹으며 오로라 예보도 확인.' },
            { time: '13:00', tone: 'green', title: '산타클로스 마을 🎅', desc: '북극선 위에 있는 산타 마을. 엽서나 기념품 구입 가능.',
                places: [
                    { name: '산타클로스 마을 (Santa Claus Village)', desc: '북극선(Arctic Circle) 위에 있는 공식 산타 마을.', map: 'Santa Claus Village Rovaniemi', coords: [66.5436, 25.8473] },
                    { name: '산타클로스 마을 허스키 썰매 투어', desc: '허스키 썰매 체험. 약 10분 간 2.5km를 타고 간식까지 제공함. 예약은 13:30.', map: 'Santa Claus Husky Park', coords: [66.5450, 25.8558] }
                ] },
            { time: '17:00', tone: 'gray', title: '숙소로 복귀', desc: '8번 버스로 산타 마을에서 숙소로 복귀. 숙소에서 가장 가까운 정류장은 Linkkari 앱 시간표로 확인' },
            { time: '이후', tone: 'green', title: '오로라 보기 🌌', desc: '맑은 밤에 시내 불빛을 벗어나야 잘 보임.',
                places: [
                    { name: '숙소 근처', desc: '숙소가 있는 동네가 외곽지역이라 크게 벗어나지 않고도 오로라를 볼 수 있음.', map: 'Rantapolku 5, 96900 Rovaniemi', coords: [66.5228, 25.7918] },
                    { name: '오우나스바라 트래킹', desc: '강 건너 동쪽의 언덕(숙소와 같은 쪽). 정상에 오르면 시내와 강이 한눈에 보이고 오로라 관측 장소로도 유명. 밤에는 미끄럽고 어두우니 헤드랜턴과 아이젠 챙기기', map: 'Ounasvaara', coords: [66.5022, 25.7669] }
                ]
            }
        ],
        stayAfter: '17:00',
        stay: {
            badge: '1.25 (월) ~ 1.26 (화) 1박',
            name: '로바니에미 에어비앤비',
            shortName: '로바니에미 숙소',
            flag: '🎅',
            mapId: 'map-rovaniemi',
            coords: [66.5228, 25.7918], // Rantapolku 5 (사아렌퀼래)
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
            { time: '07:45', tone: 'gray', title: '체크아웃 후 로바니에미 공항으로', desc: '공항은 시내에서 차로 약 10분. 이른 시간이기도 하니 택시 권장.' },
            { time: TROMSO_IN.from.time, tone: 'blue', title: '트롬쇠행 출발 ✈️', desc: '로바니에미 → 트롬쇠, 약 1시간 10분 (도착은 노르웨이 시각)' },
            { time: TROMSO_IN.to.time, tone: 'blue', title: '트롬쇠 도착 🇳🇴', desc: '노르웨이 시각 (핀란드보다 1시간 느림). 공항에서 숙소까지 버스로 약 30분.' },
            { time: '10:30', tone: 'gray', title: '숙소 체크인 전 짐 맡기기', desc: '에어비앤비 체크인 시각은 16시 이후. 숙소에 짐을 맡기고 시내 탐방.' },
            { time: '11:00', tone: 'green', title: '트롬쇠 시내 탐방', desc: '가벼운 시내 탐방',
                places: [
                    { name: '트롬쇠 극지방 박물관 (Polar Museum Tromsø)', desc: '트롬쇠의 극지방 관련 박물관. 오로라, 북극 탐험, 사냥, 어업 등 다양한 전시. 학생 요금 100 NOK', map: 'Polar Museum Tromsø', coords: [69.6523, 18.9633] },
                    { name: '트롬쇠 관광 안내소 (Tromsø Tourist Information)', desc: '트롬쇠 시내 중심부에 있는 관광 안내소. 지도와 오로라 예보 확인 가능.', map: 'Tromsø Tourist Information', coords: [69.6508, 18.9575] },
                    { name: '트롬쇠 공공 도서관 (Tromsø Public Library)', desc: '트롬쇠 시내 중심부에 있는 공공 도서관. 건물 외관이 독특하며, 내부에는 카페와 전시 공간도 있음.', map: 'Tromsø Public Library', coords: [69.6507, 18.9547] },
                    { name: '트롬쇠 대성당 (Tromsø Cathedral)', desc: '노르웨이에서 가장 북쪽에 있는 주교좌 성당. 1861년 완공된 목조 건물.', map: 'Tromsø Cathedral', coords: [69.6487, 18.9567] }
                ]
            },
            { time: '13:00', tone: 'gray', title: '점심 식사', desc: '현재 세계 최북단의 맥도날드에서 점심 식사' },
            { time: '14:00', tone: 'green', title: '노르딕 스키 투어', desc: '샬로텐룬드 공원(Charlottenlund Park)에서 노르딕 스키 체험. 약 2시간 30분 예정',
                places: [
                    { name: '샬로텐룬드 공원 (Charlottenlund Park)', desc: '트롬쇠 시내에서 북쪽으로 약 3km 떨어진 공원. 노르딕 스키 체험 장소.', map: 'Charlottenlund Park', coords: [69.6640, 18.9469] }
                ]
             },
            { time: '17:00', tone: 'gray', title: '숙소 체크인', desc: '체크인은 16시 이후 (짐은 아침에 맡겨 둠)' },
            { time: '이후', tone: 'green', title: '오로라 투어 🌌', desc: '예보 확인 후 탐방',
                places: [
                    { name: '숙소 근처', desc: '숙소 설명에 운이 좋으면 파티오에서 오로라를 볼 수 있다고 하니 우선 숙소에서 확인.', map: 'Skippergata 19B, 9008 Tromsø', coords: [69.6536, 18.9631] },
                    { name: '프레스트반네트 호수 (Prestvannet Lake)', desc: '숙소에서 약 1.8km 거리에 위치한 호수 공원. 오로라 관측 장소로 유명.', map: 'Prestvannet Lake', coords: [69.6582, 18.9356] },
                    { name: '텔레그라프북타 해변 (Telegrafbukta Beach)', desc: '숙소에서 약 3km 거리에 위치한 해변. 33번 버스로 16분 거리. 역시나 오로라 관측 장소로 유명.', map: 'Telegrafbukta Beach', coords: [69.6317, 18.9071] }
                ]
            }
        ],
        stayAfter: '10:30',
        stay: {
            badge: '1.26 (화) ~ 1.27 (수) 1박',
            name: '트롬쇠 에어비앤비',
            shortName: '트롬쇠 숙소',
            flag: '🇳🇴',
            mapId: 'map-tromso',
            coords: [69.6536, 18.9631],
            notes: [
                'Skippergata 19B, 9008 Tromsø (트롬쇠 시내)',
                '체크인은 16시 이후이나 이전에 짐을 맡겨둘 수 있다.'
            ],
            mapUrl: 'https://maps.google.com/?q=Skippergata+19B,+9008+Troms%C3%B8'
        },
        flight: LAPLAND_FLIGHTS[0] // 출발 일정 바로 밑에 바우처
    },
    {
        day: 3,
        title: '1월 27일 (수) : 트롬쇠 ➔ 헬싱키 ➔ 탐페레',
        items: [
            { time: '08:30', tone: 'gray', title: '체크아웃 및 오전 일정', desc: '대교 건너 본토 투어',
                places: [
                    { name: '트롬쇠 대교 (Tromsø Bridge)', desc: '트롬쇠 시내와 본토를 연결하는 다리. 도보로 건너며 시내와 주변 풍경을 감상 가능.', map: 'Tromsø Bridge', coords: [69.6518, 18.9754] },
                    { name: '북극 대성당 (Arctic Cathedral)', desc: '삼각형 외관의 독특한 성당. 입장료 90 NOK. 운영 시간은 공식 사이트에 주마다 올라오니 확인하고, 안 열었으면 외관만 보고 이동.', map: 'Tromsø Arctic Cathedral', coords: [69.6481, 18.9875] },
                    { name: '트롬스달렌 언덕길 / 스토르스테이넨 (Storsteinen)', desc: '트롬스달렌 주택가 언덕길을 걸어 올라 트롬쇠 전경 감상. 제설된 동네 길이라 위험하진 않지만 경사진 빙판이라 신발 아이젠(brodder) 필수. 산 위 전망대 스토르스테이넨(핀 위치)까지는 길이 이어지지 않아, 시간·예산이 되면 케이블카(Fjellheisen, 매일 9시부터, 왕복 약 500~650 NOK)로.', map: 'Tromsø city view point', coords: [69.6410, 19.0002]}
                ]
             },
            { time: '10:30', tone: 'gray', title: '공항 이동', desc: '오전 관광 마무리 후 주거지구나 대성당 앞에서 버스 탑승. 50분 정도 소요. 여의치 않다면 택시 고려. 차로는 약 15분.'},
            { time: '11:30', tone: 'gray', title: '트롬쇠 공항 도착', desc: '체크인 및 보안검색 후 점심 해결' },
            { time: TROMSO_OUT.from.time, tone: 'blue', title: '헬싱키행 출발 ✈️', desc: '트롬쇠 → 헬싱키, 약 1시간 50분 (도착은 핀란드 시각)' },
            { time: TROMSO_OUT.to.time, tone: 'blue', title: '헬싱키 공항 도착 🇫🇮', desc: '핀란드 시각' },
            { time: '17:00', tone: 'blue', title: '헬싱키 공항 ➔ 탐페레 기차 🚄', desc: '공항역에서 통근열차(I 또는 P)로 티쿠릴라 → 장거리 열차로 탐페레, 약 2시간. 예약 후 시각 수정' },
            { time: '19:00', home: '예상 시각', tone: 'blue', title: '탐페레 복귀 🏠', desc: '기차 약 2시간 기준 예상 시각. 기차 예약 후 수정' }
        ],
        flight: LAPLAND_FLIGHTS[1] // 출발 일정 바로 밑에 바우처
    }
];
