// data/copenhagen.js - 귀국 전 코펜하겐 탭 (2.1 레이오버 당일치기) 일정 데이터
// 당일치기라 Day 탭 없이: 코펜하겐행 바우처 → 아래 일정 → 인천행 바우처 (render.js 6-1)
// 비행기 시각은 data/flights.js의 귀국편(FLIGHTS[1])에서 가져옴 → 바뀌면 flights.js만 고치면 됨
// items 형식은 data/helsinki.js와 같음 (tone, places 설명은 그 파일 맨 위 참고)
// 시각은 현지 시각: 덴마크 = 핀란드 - 1시간
// '미정'인 시각과 장소는 정해지면 바꿔 주세요

const CPH_IN = FLIGHTS[1].legs[0];  // 헬싱키 → 코펜하겐
const CPH_OUT = FLIGHTS[1].legs[1]; // 코펜하겐 → 인천

const COPENHAGEN_DAY = {
    title: '2월 1일 (월) : 헬싱키 ➔ 코펜하겐 ➔ 인천',
    items: [
        { time: CPH_IN.to.time, tone: 'blue', title: '코펜하겐 도착 🇩🇰', desc: '덴마크 시각 (핀란드보다 1시간 느림). 짐이 인천까지 바로 가면 그대로 공항 밖으로' },
        { time: '17:30', tone: 'blue', title: '메트로 M2로 시내 🚇', desc: '공항역(Lufthavnen)에서 콩겐스 뉘토르(Kongens Nytorv)까지 약 15분. 메트로는 24시간 운행' },
        { time: '미정', tone: 'green', title: '코펜하겐 시내', desc: '해가 이미 진 시간이라 야경 위주. 정해지면 장소(places)를 추가',
            places: [
                { name: '뉘하운 (Nyhavn)', desc: '알록달록한 집들이 늘어선 운하. 겨울 야경과 따뜻한 저녁 식사', map: 'Nyhavn Copenhagen', coords: [55.6798, 12.5911] }
            ] },
        { time: '20:30', tone: 'blue', title: '공항으로 복귀 🚇', desc: '메트로 M2로 약 15분. 늦어도 출발 2시간 30분 전에는 공항으로' },
        { time: '21:00', tone: 'gray', title: '공항 도착 · 보안검색 · 출국 심사', desc: '쉥겐 지역을 떠나는 비행이라 출국 심사가 있음. 면세점에서 남은 크로네·유로 정리' }
    ]
};
