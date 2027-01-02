// render.js - data/*.js의 데이터를 HTML로 그려주는 템플릿 함수 모음
// app.js(지도 초기화 등)보다 먼저 로드되어야 합니다.

// 0. 공통 날짜 도우미 (데이터의 날짜는 모두 'YYYY-MM-DD')
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const pad2 = (n) => String(n).padStart(2, '0');
const parseDate = (key) => new Date(`${key}T00:00:00`);
const toDateKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const formatMonthDay = (d) => `${d.getMonth() + 1}/${d.getDate()}`;                           // 1/3
const formatShortDate = (d) => `${formatMonthDay(d)} (${WEEKDAYS[d.getDay()]})`;               // 1/3 (일)
const formatDotDate = (d) => `${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} (${WEEKDAYS[d.getDay()]})`; // 01.03 (일)
const formatFullDotDate = (d) => `${d.getFullYear()}.${formatDotDate(d)}`;                    // 2027.01.03 (일)
const formatKoreanDate = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일`;                      // 1월 3일

// 1. 타임라인 점/시간 색상 (Tailwind가 클래스를 인식하도록 전체 문자열로 작성)
const TIMELINE_TONES = {
    blue:  { dot: 'bg-blue-500',                time: 'text-blue-600 dark:text-blue-400' },
    gray:  { dot: 'bg-gray-300 dark:bg-gray-600', time: 'text-gray-500' },
    green: { dot: 'bg-emerald-500',             time: 'text-emerald-600 dark:text-emerald-400' }
};

// 1-1. 여행지별 강조색 (Day 배지, 숙소 배지에 사용 / 탭 배너와 안내 상자 색은 index.html에서 같은 색으로)
const PLACE_THEMES = {
    blue:  'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
    red:   'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300',
    emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
};

// 2. 타임라인 항목 1개
// places: 일정 아래에 붙는 장소 목록 [{ name, desc, map, coords }] (name 외에는 선택)
//   map: Google 지도 검색어 → "지도 ↗" 링크 / coords: [위도, 경도] → 일정 아래 작은 지도에 번호 핀
// 장소 지도는 app.js가 카드를 펼칠 때 PLACE_MAPS(지도 상자 id → 좌표 있는 장소 목록)를 보고 만듦
const PLACE_MAPS = {};
const PLACE_NUMBER_CLASS = 'inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500 text-white text-[10px] font-bold';

function renderPlace(place, number, mapId) {
    const mapLink = place.map
        ? ` <a href="https://maps.google.com/?q=${encodeURIComponent(place.map)}" target="_blank" class="font-bold text-blue-500 hover:underline whitespace-nowrap">지도 ↗</a>`
        : '';
    // 지도에 핀이 있는 장소는 번호를 붙이고, 누르면 지도가 그 핀으로 이동
    const marker = number ? `<span class="${PLACE_NUMBER_CLASS} mr-1 align-[-2px]">${number}</span>` : `${place.icon || '📍'} `; // icon: 📍 대신 쓸 이모지 (선택)
    const target = number ? ` data-place-map="${mapId}" data-place-index="${number - 1}"` : '';
    return `
        <li${target} class="bg-gray-50 dark:bg-nordic-800 rounded-lg px-3 py-2${number ? ' cursor-pointer hover:bg-blue-50 dark:hover:bg-nordic-700 transition-colors' : ''}">
            <p class="font-bold text-gray-700 dark:text-gray-300">${marker}${place.name}${mapLink}</p>
            ${place.desc ? `<p class="text-gray-500 dark:text-gray-400 mt-0.5">${place.desc}</p>` : ''}
            ${place.tip ? `<p class="text-gray-500 dark:text-gray-400 mt-0.5">💡 ${place.tip}</p>` : ''}
            ${place.warn ? `<p class="mt-1"><span class="inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">⚠️ ${place.warn}</span></p>` : ''}
        </li>`;
}

function renderPlaces(places) {
    const pinned = places.filter(place => place.coords);
    const mapId = pinned.length ? `place-map-${Object.keys(PLACE_MAPS).length + 1}` : '';
    if (mapId) PLACE_MAPS[mapId] = pinned;
    const mapBox = mapId
        ? `<div class="relative h-48 mt-2 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700"><div id="${mapId}" class="place-map absolute inset-0 z-0"></div></div>`
        : '';
    const list = places.map(place => renderPlace(place, pinned.indexOf(place) + 1, mapId)).join('');
    return `${mapBox}<ul class="mt-2 space-y-1.5 text-xs">${list}</ul>`;
}

// extra: 이 일정 바로 아래에 붙일 화면 조각 (예: 숙소 카드)
// data-timeline-time: '지금' 표시용 (app.js 12-4, 일정들을 감싼 상자의 data-timeline-date가 오늘이면 표시)
function renderTimelineItem(item, extra = '') {
    const tone = TIMELINE_TONES[item.tone] || TIMELINE_TONES.gray;
    return `
        <div data-timeline-time="${item.time}" class="relative pl-4">
            <div class="absolute w-3 h-3 ${tone.dot} rounded-full -left-[7px] top-1 shadow-sm ring-4 ring-white dark:ring-nordic-900"></div>
            <div class="flex items-baseline gap-2">
                <span class="font-bold ${tone.time} flex-shrink-0 text-sm tabular-nums">${item.time}</span>
                <h5 class="font-bold text-gray-800 dark:text-gray-200 text-sm min-w-0">${item.title}</h5>
            </div>
            ${item.desc ? `<p class="text-xs text-gray-500 dark:text-gray-400 mt-1">${item.desc}</p>` : ''}
            ${item.places ? renderPlaces(item.places) : ''}
            ${extra}
        </div>`;
}

// 3. 숙소 카드 (지도 포함)
// inline: 일정 항목 안에 붙일 때 (위 간격을 좁게)
function renderStayCard(stay, theme = 'blue', inline = false) {
    return `
        <div class="bg-white dark:bg-nordic-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-3 ${inline ? 'mt-3' : 'mt-6'}">
            <div class="flex justify-between items-start mb-2">
                <div>
                    <span class="${PLACE_THEMES[theme]} text-[10px] font-bold px-2 py-0.5 rounded">${stay.badge}</span>
                    <h4 class="font-bold text-gray-800 dark:text-gray-100 mt-1.5">${stay.name}</h4>
                </div>
                <span class="text-lg">${stay.flag}</span>
            </div>

            <div class="relative w-full h-52 bg-gray-200 dark:bg-gray-800 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700 my-3">
                <div id="${stay.mapId}" class="absolute inset-0 z-0"></div>
            </div>

            <div class="space-y-2 text-xs text-gray-600 dark:text-gray-300">
                <div class="flex flex-col md:flex-row md:justify-between md:items-end gap-3 pt-1 text-gray-500 dark:text-gray-400">
                    <ul class="list-disc list-inside space-y-1">
                        ${stay.notes.map(note => `<li>${note}</li>`).join('')}
                    </ul>
                    <a href="${stay.mapUrl}" target="_blank" class="text-blue-500 font-bold hover:underline text-right whitespace-nowrap">Google 지도 열기 ↗</a>
                </div>
            </div>
        </div>`;
}

// 4. 공통 아코디언 카드 틀 (배지 + 제목 + 펼쳐지는 본문)
function renderAccordion({ badge, badgeClass, title, bodyClass, body }) {
    return `
        <details class="group bg-white dark:bg-nordic-900 rounded-xl shadow-sm border dark:border-gray-800 overflow-hidden">
            <summary class="flex justify-between items-center p-4 cursor-pointer list-none [&::-webkit-details-marker]:hidden hover:bg-gray-50 dark:hover:bg-nordic-800 transition-colors">
                <div class="flex items-center gap-3">
                    <span class="${badgeClass} text-xs font-bold px-2.5 py-1 rounded-md">${badge}</span>
                    <h4 class="font-bold text-gray-800 dark:text-gray-200">${title}</h4>
                </div>
                <span class="text-gray-400 text-xs transition-transform duration-300 group-open:rotate-180">▼</span>
            </summary>
            <div class="${bodyClass} border-t border-gray-100 dark:border-gray-800">
                ${body}
            </div>
        </details>`;
}

// 5. Day 탭 (사진 배너 바로 아래, Day 1 | Day 2 | Day 3 을 좌우로 넘겨 보기), theme은 PLACE_THEMES의 키
// 탭에는 Day 번호 + day.title의 ' : ' 앞(날짜)만, 제목 전체는 본문 맨 위 / 전환은 app.js 12-1
// 숙소 카드는 보통 그날 일정 맨 아래, day.stayAfter: '03:00'처럼 시각을 적으면 그 일정 바로 밑에
// day.flight: 항공편 바우처 (출발 전 탭과 같은 renderFlightLeg 모양, 펼친 상태로)
//   일정 중에 첫 구간 출발 시각과 같은 시각의 일정이 있으면 그 바로 밑(출발과 도착 사이), 없으면 그날 맨 아래
const DAY_TAB_ACTIVE = {
    blue: 'aria-selected:border-blue-500 aria-selected:text-blue-700 dark:aria-selected:text-blue-400',
    amber: 'aria-selected:border-amber-500 aria-selected:text-amber-700 dark:aria-selected:text-amber-400',
    red: 'aria-selected:border-red-500 aria-selected:text-red-700 dark:aria-selected:text-red-400',
    emerald: 'aria-selected:border-emerald-500 aria-selected:text-emerald-700 dark:aria-selected:text-emerald-400'
};
function renderDayFlight(flight, inline = false) {
    const tone = FLIGHT_TONES[flight.tone] || FLIGHT_TONES.blue;
    return `
        <div class="${inline ? 'mt-3' : 'mt-6'}">
            <p class="flex items-center gap-2 mb-2 text-sm font-bold text-gray-700 dark:text-gray-200">✈️ 항공편 바우처 <span class="${tone.badge} text-xs font-bold px-2 py-0.5 rounded-md">${flight.badge}</span></p>
            ${flight.legs.map((leg, i) => renderFlightLeg(leg, i === flight.legs.length - 1)).join('')}
        </div>`;
}
const flightDeparture = (day) => day.flight.legs[0].from.time; // 바우처를 끼울 일정의 시각
// 기념일 (data/finland.js의 SPECIAL_DAYS): 여행 Day는 제목의 'N월 N일'로 날짜를 찾음 (여행은 모두 2027년)
const TRIP_YEAR = 2027;
// '1월 16일 (토) : …' → '2027-01-16' (없으면 null)
function dateKeyOfTitle(title) {
    const m = title.match(/(\d+)월 (\d+)일/);
    return m ? `${TRIP_YEAR}-${pad2(Number(m[1]))}-${pad2(Number(m[2]))}` : null;
}
function specialOfTitle(title) {
    const key = dateKeyOfTitle(title);
    return key ? SPECIAL_DAYS[key] : null;
}
// 은근한 연분홍 배지 (예: 🎂 생일)
const renderSpecialBadge = (special) => special ? ` <span class="inline-block align-middle ml-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-pink-100 text-pink-700 dark:bg-pink-900/40 dark:text-pink-300">${special.icon} ${special.label}</span>` : '';
function renderDayTabs(days, theme = 'blue') {
    const tabs = days.map((day, i) => {
        const date = day.title.includes(' : ') ? day.title.split(' : ')[0] : '';
        const special = specialOfTitle(day.title);
        return `
            <button type="button" role="tab" data-day-tab="${i}" aria-selected="${i === 0}" class="min-w-0 px-1 py-2.5 border-b-2 border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors ${DAY_TAB_ACTIVE[theme]}">
                <span class="block text-sm font-black">Day ${day.day}</span>
                ${date ? `<span class="block text-[11px] font-medium opacity-80">${date}${special ? ` ${special.icon}` : ''}</span>` : ''}
            </button>`;
    }).join('');
    const panels = days.map((day, i) => `
        <div role="tabpanel" data-day-panel="${i}" class="px-3 pb-4 pt-3 sm:px-4"${i === 0 ? '' : ' hidden'}>
            <h4 class="font-bold text-gray-800 dark:text-gray-200 mb-1"><span class="${PLACE_THEMES[theme]} text-xs font-bold px-2 py-0.5 rounded-md mr-1.5 align-middle">Day ${day.day}</span>${day.title}${renderSpecialBadge(specialOfTitle(day.title))}</h4>
            <div data-timeline-date="${dateKeyOfTitle(day.title)}" class="relative border-l-2 border-dashed border-gray-200 dark:border-gray-700 ml-1.5 mt-4 mb-2 space-y-6">
                ${day.items.map(item => renderTimelineItem(item,
                    (day.stay && item.time === day.stayAfter ? renderStayCard(day.stay, theme, true) : '')
                    + (day.flight && item.time === flightDeparture(day) ? renderDayFlight(day.flight, true) : ''))).join('')}
            </div>
            ${day.stay && !day.items.some(item => item.time === day.stayAfter) ? renderStayCard(day.stay, theme) : ''}
            ${day.flight && !day.items.some(item => item.time === flightDeparture(day)) ? renderDayFlight(day.flight) : ''}
        </div>`).join('');
    return `
        <div data-day-tabs class="bg-white dark:bg-nordic-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div role="tablist" class="grid border-b border-gray-200 dark:border-gray-700" style="grid-template-columns: repeat(${days.length}, minmax(0, 1fr))">${tabs}</div>
            ${panels}
        </div>`;
}

// 6. 패킹 리스트 (가방 → 그룹 → 체크 항목)
// 체크 상태 저장/취소선 처리는 app.js의 .pack-chk 로직이 담당
function renderPackingItem(item) {
    const note = item.note ? ` <span class="text-xs font-normal text-gray-400">(${item.note})</span>` : '';
    const warn = item.warn ? ` <span class="text-xs font-normal text-red-400">(${item.warn})</span>` : '';
    return `<label class="flex items-center gap-3 cursor-pointer"><input type="checkbox" id="${item.id}" class="pack-chk w-4 h-4 rounded text-blue-600 focus:ring-blue-500"><span class="text-sm font-medium text-gray-700 dark:text-gray-200 leading-snug">${item.label}${note}${warn}</span></label>`;
}

function renderPackingGroup(group) {
    return `
        <div>
            <h4 class="text-xs font-bold text-blue-600 dark:text-blue-400 tracking-tight mb-2.5 flex items-center gap-1.5">
                <span>${group.icon}</span><span>${group.title}</span>
            </h4>
            <div class="space-y-2.5 pl-1">
                ${group.items.map(renderPackingItem).join('')}
            </div>
        </div>`;
}

function renderPackingBag(bag) {
    return renderAccordion({
        badge: bag.badge,
        badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
        title: bag.title,
        bodyClass: 'p-4 pt-3 space-y-5',
        body: bag.groups.map(renderPackingGroup).join('')
    });
}

// 7. 상세 예산 계획표 (전체 → 카테고리 → 세부 항목)
// 현지 통화 항목은 현지 금액 왼쪽에 유로 환산값을 작게 병기
// data-budget가 붙은 유로 금액은 환율을 받아오면 updateBudgetAmounts가 다시 계산
// .krw-calc의 원화 환산은 app.js의 환율 로직이 data-eur 값을 읽어서 채움
const formatEur = (eur) => `€${Math.round(eur).toLocaleString('en-US')}`;

// data-budget 값: 'total' | '카테고리 번호' | '카테고리 번호:항목 번호'
function getBudgetEur(key) {
    if (key === 'total') return getBudgetTotal();
    const [catIndex, itemIndex] = String(key).split(':');
    const items = BUDGET_PLAN[catIndex].items;
    if (itemIndex === undefined) return sumEur(items);
    return items[itemIndex].divider ? groupEur(items, Number(itemIndex)) : itemEur(items[itemIndex]);
}

const renderBudgetEur = (key) => `<span data-budget="${key}">${formatEur(getBudgetEur(key))}</span>`;
const renderBudgetKrw = (key, className) => `<span class="${className} krw-calc" data-budget="${key}" data-eur="${getBudgetEur(key)}"></span>`;

function updateBudgetAmounts() {
    document.querySelectorAll('[data-budget]').forEach(el => {
        const eur = getBudgetEur(el.dataset.budget);
        if (el.classList.contains('krw-calc')) el.dataset.eur = eur;
        else el.textContent = formatEur(eur);
    });
}

function renderBudgetItem(item, catIndex, itemIndex) {
    const key = `${catIndex}:${itemIndex}`;
    // 구분선 { divider: '1주차 · 스톡홀름' } + 오른쪽에 소계 (맨 위 구분선은 선 없이 제목만)
    if (item.divider) {
        return `<div class="flex justify-between pt-2 first:pt-0 border-t first:border-0 border-dashed border-gray-200 dark:border-gray-700 text-[10px] font-bold text-gray-400 dark:text-gray-500"><span>${item.divider === true ? '' : item.divider}</span><span>소계 ${renderBudgetEur(key)}</span></div>`;
    }
    const amount = item.currency && item.currency !== 'EUR'
        ? `<span class="text-[10px] text-gray-400 mr-1">≈${renderBudgetEur(key)}</span>${formatMoney(item.amount, item.currency)}`
        : formatMoney(item.amount); // 직접 적은 유로 금액은 소수점까지 그대로 (환산값/합계만 반올림)
    return `<div class="flex justify-between gap-2"><span>${item.label}</span><span class="whitespace-nowrap">${amount} ${renderBudgetKrw(key, 'text-[10px] text-gray-400 ml-1')}</span></div>`;
}

function renderBudgetCategory(cat, catIndex) {
    return `
        <details class="group border-b dark:border-gray-800 last:border-0">
            <summary class="flex justify-between items-center font-semibold cursor-pointer list-none [&::-webkit-details-marker]:hidden p-3 hover:bg-gray-50 dark:hover:bg-nordic-800 rounded-lg transition-colors">
                <div class="flex items-center gap-2">
                    <span class="text-base">${cat.icon}</span>
                    <span class="text-sm text-gray-800 dark:text-gray-200">${cat.title}</span>
                </div>
                <div class="flex items-center gap-3">
                    <div class="text-right">
                        <span class="font-bold text-blue-600 dark:text-blue-400">${renderBudgetEur(catIndex)}</span>
                        ${renderBudgetKrw(catIndex, 'block text-[10px] text-gray-400 font-normal mt-0.5')}
                    </div>
                    <span class="text-gray-400 text-xs transition-transform duration-300 group-open:rotate-180">▼</span>
                </div>
            </summary>
            <div class="text-xs text-gray-500 dark:text-gray-400 px-3 pb-3 space-y-2">
                ${cat.items.map((item, itemIndex) => renderBudgetItem(item, catIndex, itemIndex)).join('')}
            </div>
        </details>`;
}

function renderBudgetPlan(plan) {
    return `
        <button onclick="toggleBudgetTable()" class="w-full flex justify-between items-center p-4 focus:outline-none hover:bg-gray-50 dark:hover:bg-nordic-800 transition-colors">
            <div class="flex items-center gap-2">
                <span class="text-lg">💶</span>
                <h3 class="font-bold text-gray-800 dark:text-gray-100">상세 예산 계획표</h3>
            </div>
            <div class="flex items-center gap-3">
                <div class="text-right">
                    <span class="text-lg font-black text-blue-600 dark:text-blue-400">${renderBudgetEur('total')}</span>
                    ${renderBudgetKrw('total', 'block text-[10px] text-gray-400 font-normal mt-0.5')}
                </div>
                <span id="budget-toggle-icon" class="text-gray-500 transform transition-transform duration-300">▼</span>
            </div>
        </button>

        <div id="budget-table-content" class="hidden border-t dark:border-gray-800 p-2">
            ${plan.map((cat, catIndex) => renderBudgetCategory(cat, catIndex)).join('')}
        </div>`;
}

// 가계부 통화 선택칸 (data/currency.js 순서대로)
const renderCurrencyOptions = () => Object.entries(CURRENCIES)
    .map(([code, currency]) => `<option value="${code}">${currency.prefix.trim()}</option>`).join('');

// 8. 항공편 바우처 (출국/귀국 → 구간 + 경유 대기)
const FLIGHT_TONES = {
    blue: {
        badge: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
        layover: 'text-blue-700 dark:text-blue-300 bg-blue-100/50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800/50'
    },
    red: {
        badge: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300',
        layover: 'text-red-700 dark:text-red-300 bg-red-100/50 dark:bg-red-900/30 border-red-200 dark:border-red-800/50'
    }
};

// 같은 공항 현지 시각끼리의 차이 ('05:25' → '07:55' = '2시간 30분'), 자정을 넘기면 다음 날로 계산
function formatLayover(arrive, depart) {
    const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const diff = (toMin(depart) - toMin(arrive) + 24 * 60) % (24 * 60);
    const h = Math.floor(diff / 60), m = diff % 60;
    return m ? `${h}시간 ${m}분` : `${h}시간`;
}

function renderAirport(stop, label, nextDay) {
    const dayBadge = nextDay ? `<span class="text-[10px] font-bold text-red-500 bg-red-50 dark:bg-red-900/30 px-1.5 py-0.5 rounded">+1일</span>` : '';
    return `
        <div>
            <div class="flex items-center gap-2">
                <span class="text-xl font-bold text-blue-600 dark:text-blue-400">${stop.code}</span>
                <span class="text-sm font-medium text-gray-600 dark:text-gray-300">${stop.city}</span>
                ${dayBadge}
            </div>
            <span class="text-xs text-gray-500">${formatDotDate(parseDate(stop.date))} ${label}</span>
        </div>`;
}

function renderFlightLeg(leg, isLast) {
    const dot = (pos) => `<div class="absolute w-2 h-2 rounded-full bg-gray-400 dark:bg-gray-500 ${pos} -left-[3px]"></div>`;
    return `
        <div class="grid grid-cols-[auto_1fr] gap-5 bg-gray-50 dark:bg-nordic-950 p-5 rounded-xl border dark:border-gray-800${isLast ? '' : ' mb-2'}">
            <div class="flex flex-col items-center">
                <span class="text-3xl font-black tracking-tight text-gray-900 dark:text-gray-100">${leg.from.time}</span>
                <div class="flex-1 min-h-[5.5rem] my-2 border-l-2 border-dashed border-gray-300 dark:border-gray-600 relative">
                    ${dot('-top-1')}
                    ${dot('-bottom-1')}
                </div>
                <span class="text-3xl font-black tracking-tight text-gray-900 dark:text-gray-100">${leg.to.time}</span>
            </div>

            <div class="flex flex-col justify-between py-1">
                ${renderAirport(leg.from, '출발', false)}

                <div class="flex items-center gap-2 my-2">
                    <span class="text-gray-400 text-sm">✈️</span>
                    <span class="text-xs font-mono font-bold bg-white dark:bg-gray-800 px-2.5 py-0.5 rounded-md shadow-sm border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200">${leg.flightNo}</span>
                    <span class="text-xs font-medium text-gray-500">${leg.duration}</span>
                </div>

                ${renderAirport(leg.to, '도착', leg.from.date !== leg.to.date)}
            </div>
        </div>`;
}

function renderLayover(prevLeg, nextLeg, tone) {
    const note = prevLeg.layoverNote ? ` (${prevLeg.layoverNote})` : '';
    return `
        <div class="pl-[6.5rem] my-3">
            <span class="inline-block text-xs font-bold ${tone.layover} py-1.5 px-3 rounded-lg border shadow-sm">
                ⏳ ${prevLeg.to.city} 대기 ${formatLayover(prevLeg.to.time, nextLeg.from.time)}${note}
            </span>
        </div>`;
}

function renderFlight(flight) {
    const tone = FLIGHT_TONES[flight.tone] || FLIGHT_TONES.blue;
    const first = flight.legs[0];
    const last = flight.legs[flight.legs.length - 1];
    const body = flight.legs.map((leg, i) => {
        const isLast = i === flight.legs.length - 1;
        return renderFlightLeg(leg, isLast) + (isLast ? '' : renderLayover(leg, flight.legs[i + 1], tone));
    }).join('');

    return renderAccordion({
        badge: flight.badge,
        badgeClass: tone.badge,
        title: `${formatFullDotDate(parseDate(first.from.date))} ➔ ${last.to.city}(${last.to.code})`,
        bodyClass: 'p-4 pt-1',
        body
    });
}

// 6-1. 귀국 전 코펜하겐 탭 (당일 레이오버): 코펜하겐행 바우처 → 시내 일정 → 인천행 바우처
// flight: data/flights.js의 귀국편(2구간)을 한 구간씩 바우처로 / day: data/copenhagen.js
function renderLayoverDay(flight, day) {
    const [inLeg, outLeg] = flight.legs;
    const leg = (badge, tone, l) => renderDayFlight({ badge, tone, legs: [l] });
    return `
        ${leg(`${inLeg.to.city}행`, 'blue', inLeg).replace('mt-6', '')}
        <div class="bg-white dark:bg-nordic-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 px-3 pb-4 pt-3 sm:px-4 my-6">
            <h4 class="font-bold text-gray-800 dark:text-gray-200 mb-1">${day.title}${renderSpecialBadge(specialOfTitle(day.title))}</h4>
            <div data-timeline-date="${dateKeyOfTitle(day.title)}" class="relative border-l-2 border-dashed border-gray-200 dark:border-gray-700 ml-1.5 mt-4 mb-2 space-y-6">
                ${day.items.map(item => renderTimelineItem(item)).join('')}
            </div>
        </div>
        ${leg(`${outLeg.to.city}행`, 'red', outLeg).replace('mt-6', '')}`;
}

// 9. 준비 로드맵 카드 (체크 상태 저장은 app.js의 .pack-chk 로직이 담당)
const ROADMAP_TONES = {
    plain: {
        card: 'bg-white dark:bg-nordic-900 border border-gray-200 dark:border-gray-800',
        period: 'text-gray-400', title: 'text-gray-800 dark:text-gray-200',
        list: 'text-gray-600 dark:text-gray-400', hover: 'hover:text-gray-900 dark:hover:text-gray-200'
    },
    soft: {
        card: 'bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/50',
        period: 'text-blue-500', title: 'text-gray-800 dark:text-gray-200',
        list: 'text-gray-600 dark:text-gray-400', hover: 'hover:text-gray-900 dark:hover:text-gray-200'
    },
    strong: {
        card: 'bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800',
        period: 'text-blue-600 dark:text-blue-400', title: 'text-blue-900 dark:text-blue-200',
        list: 'text-blue-800/70 dark:text-blue-300/70', hover: 'hover:text-blue-900 dark:hover:text-blue-200'
    }
};

// 가로 스크롤 끝까지 밀었을 때 카드가 화면에 붙지 않게 하는 여백
const SCROLL_END_SPACER = `<div class="flex-shrink-0 w-4 pointer-events-none md:hidden"></div>`;

function renderRoadmapCard(card) {
    const tone = ROADMAP_TONES[card.tone] || ROADMAP_TONES.plain;
    const items = card.items.map(item => `<li><label class="flex items-start gap-2 cursor-pointer ${tone.hover} transition-colors"><input type="checkbox" id="${item.id}"${item.checked ? ' checked' : ''} class="pack-chk mt-0.5 w-3.5 h-3.5 text-blue-600 rounded border-gray-300 focus:ring-blue-500"><span class="leading-snug">${item.label}</span></label></li>`).join('');
    return `
        <div class="flex-shrink-0 w-52 ${tone.card} rounded-xl p-4 shadow-sm">
            <div class="text-xs font-bold ${tone.period} mb-1">${card.period}</div>
            <h4 class="font-bold text-sm mb-2 ${tone.title}">${card.title}</h4>
            <ul class="text-xs ${tone.list} space-y-2">
                ${items}
            </ul>
        </div>`;
}

// 10. 당일 공항 여정 단계 카드 (마지막 카드를 제외하고 다음 카드로 점선 연결)
function renderAirportStep(step, isLast) {
    const card = step.highlight
        ? { bg: 'bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800', title: 'text-blue-800 dark:text-blue-300', desc: 'text-blue-600 dark:text-blue-400' }
        : { bg: 'bg-white dark:bg-nordic-900 border border-gray-200 dark:border-gray-800', title: 'text-gray-800 dark:text-gray-200', desc: 'text-gray-500' };
    const connector = isLast ? '' : `<div class="absolute top-1/2 -right-6 w-6 h-0 border-t-2 border-dotted border-gray-400 dark:border-gray-600" style="margin-top: -1px;"></div>`;
    return `
        <div class="relative flex-shrink-0 w-28 ${card.bg} rounded-xl p-3 shadow-sm z-10 text-center">
            ${connector}
            <div class="text-2xl mb-2">${step.icon}</div>
            <h4 class="font-bold text-xs ${card.title}">${step.title}</h4>
            <p class="text-[10px] ${card.desc} mt-1">${step.desc}</p>
            ${step.note ? `<span class="inline-block mt-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">${step.note}</span>` : ''}
        </div>`;
}

// 11. 핀란드 주차별 일정 (카드 하나 안에 주차 탭 + 날짜 행, 포인트 색은 탐페레 탭에 맞춘 호박색)
// 탭 클릭 전환은 app.js의 주차 탭 로직이 담당 (아래 클래스 상수를 함께 사용)
const WEEK_TAB_BASE = 'week-tab flex-1 min-w-[4.5rem] py-3 border-b-2 text-sm font-bold transition-colors';
const WEEK_TAB_ACTIVE = 'border-amber-500 text-amber-700 dark:text-amber-400';
const WEEK_TAB_INACTIVE = 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300';


function getDatesInRange(start, end) {
    const dates = [];
    for (let d = parseDate(start); d <= parseDate(end); d.setDate(d.getDate() + 1)) {
        dates.push(new Date(d));
    }
    return dates;
}

// 탐페레 일상 날짜 맞바꾸기 (바꾸는 동작은 app.js 12-2, 기기 동기화되는 'finlandSwaps'에 저장)
// { '2027-01-12': '2027-01-14' } = 1/12 칸에 원래 1/14 일정을 보여 줌 (data/finland.js는 그대로 둠)
const FINLAND_SWAP_KEY = 'finlandSwaps';
function loadFinlandSwaps() {
    try { return JSON.parse(localStorage.getItem(FINLAND_SWAP_KEY)) || {}; } catch (e) { return {}; }
}
let finlandSwaps = loadFinlandSwaps();
const finlandSourceOf = (key) => finlandSwaps[key] || key;
// 사이트에서 직접 추가한 일정 (추가/삭제는 app.js 12-3, 기기 동기화되는 'finlandPlans')
// { 원래 날짜: [{ id, time, title, desc, place(TAMPERE_PLACES의 id) }] } → 날짜를 맞바꾸면 같이 옮겨 감
const FINLAND_PLAN_KEY = 'finlandPlans';
function loadFinlandPlans() {
    try { return JSON.parse(localStorage.getItem(FINLAND_PLAN_KEY)) || {}; } catch (e) { return {}; }
}
let finlandPlans = loadFinlandPlans();
const TAMPERE_PLACE_BY_ID = Object.fromEntries(TAMPERE_PLACES.map(place => [place.id, place]));
const timeOrder = (time) => /^\d{1,2}:\d{2}$/.test(time) ? time.padStart(5, '0') : '99:99'; // '미정' 등은 맨 뒤

// 그 날짜 칸에 보여 줄 일정 (data/finland.js 일정 + 직접 추가한 일정을 시각순으로, movedFrom: 다른 날에서 옮겨 왔으면 원래 날짜)
function getFinlandDay(key) {
    const source = finlandSourceOf(key);
    const base = FINLAND_SCHEDULE[source] || {};
    const added = (finlandPlans[source] || []).map(item => ({ ...item, added: true, source }));
    const items = [...(base.items || []), ...added]
        .map((item, index) => ({ item, index }))
        .sort((a, b) => timeOrder(a.item.time).localeCompare(timeOrder(b.item.time)) || a.index - b.index)
        .map(({ item }) => item);
    return { ...base, items, movedFrom: source !== key ? source : null };
}
// 원래 날짜(source)에 보여 줄 내용이 있는지 (날짜 맞바꾸기 정리용)
const finlandHasContent = (source) => {
    const base = FINLAND_SCHEDULE[source];
    return !!(base && (base.title || (base.items && base.items.length))) || !!(finlandPlans[source] && finlandPlans[source].length);
};

// 장소별 방문 횟수: 오늘 이전 날짜의 일정에 들어간 횟수 (날짜 맞바꾸기 반영)
function placeVisitCounts(todayKey = toDateKey(new Date())) {
    const counts = {};
    FINLAND_WEEKS.forEach(week => getDatesInRange(week.start, week.end).forEach(date => {
        const key = toDateKey(date);
        if (key >= todayKey) return;
        getFinlandDay(key).items.forEach(item => { if (item.place) counts[item.place] = (counts[item.place] || 0) + 1; });
    }));
    return counts;
}
const renderVisitChip = (count) => count
    ? ` <span class="inline-block align-middle text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">✔ ${count}회 방문</span>`
    : '';

// 일상 탭 일정 1개: 장소(place)는 장소 목록에서 찾아 붙이고, 직접 추가한 일정에는 지우기 버튼
function renderFinlandItem(item, visits) {
    const place = item.place && TAMPERE_PLACE_BY_ID[item.place];
    const view = item.added ? { ...item, title: escapeMealText(item.title), desc: item.desc ? escapeMealText(item.desc) : '' } : { ...item };
    if (place) view.places = [...(item.places || []), { icon: place.icon, name: `${place.name}${renderVisitChip(visits[place.id])}`, desc: place.desc, tip: place.tip, warn: place.warn, map: place.map, coords: place.coords }];
    const extra = item.added
        ? `<button type="button" data-plan-delete="${item.source}|${escapeMealText(item.id)}" class="mt-1.5 text-[11px] font-bold text-gray-400 hover:text-red-500">✕ 이 일정 지우기</button>`
        : '';
    return renderTimelineItem(view, extra);
}
const SWAP_BUTTON = 'px-2.5 py-1 rounded-full text-xs font-bold border transition-colors';

// 외부 여행 날이면 그날 정보 (여행 탭의 Day 날짜 기준, 고정이라 다른 날과 바꿀 수 없음)
// item: 일정 줄에 한 줄로 들어가는 문장 (누르면 그 여행 페이지로, 동작은 app.js 2-4)
// 첫날 시각은 여행 일정에서 leave: true가 붙은 항목, 마지막 날은 home이 붙은 '탐페레 복귀' 항목 (home: true 또는 '예상 시각' 같은 메모)
// canPlan: 떠나기 전이나 돌아온 뒤에 탐페레에 있는 날 → '＋ 일정 추가'를 남김
function getFinlandTrip(key) {
    const link = (text) => `<button type="button" data-trip-go="${key}" class="text-left text-blue-600 dark:text-blue-400 hover:underline">${text} →</button>`;
    // 받침에 맞춰 '로/으로' (런던으로, 코펜하겐으로)
    const toward = (name) => { const last = (name.charCodeAt(name.length - 1) - 0xAC00) % 28; return `${name}${last === 0 || last === 8 ? '로' : '으로'}`; };

    for (const trip of TODAY_TRIPS) {
        if (trip.tabId === 'tab-helsinki') continue; // 탐페레 입주 전 여행
        const index = trip.days.findIndex(day => dateKeyOfTitle(day.title) === key);
        if (index === -1) continue;
        const isFirst = index === 0, isLast = index === trip.days.length - 1;
        const move = isFirst || isLast ? trip.days[index].items.find(item => isFirst ? item.leave : item.home) : null;
        const beforeDawn = isFirst && move && move.time < '06:00';
        return {
            tabId: trip.tabId, dayIndex: index, canPlan: (isFirst && !beforeDawn) || isLast,
            title: `${trip.icon} ${isFirst ? `${trip.dest || trip.name} 여행 출발` : isLast ? '탐페레로 돌아오는 날' : `${trip.name} 여행 ${index + 1}일차`}`,
            item: {
                time: move ? move.time : '종일', tone: 'blue',
                title: link(isFirst ? `${toward(trip.name)} 여행을 떠나요` : isLast ? '탐페레로 돌아와요' : `${trip.name} 여행 중이에요`),
                desc: move && typeof move.home === 'string' ? move.home : beforeDawn ? '전날 밤에 역으로 나가기' : ''
            }
        };
    }
    if (dateKeyOfTitle(COPENHAGEN_DAY.title) === key) {
        return { tabId: 'tab-return', title: '🇩🇰 코펜하겐 경유', item: { time: RETURN_FIRST.to.time, tone: 'blue', title: link('코펜하겐에 잠깐 들러요'), desc: '덴마크 시각' } };
    }
    return null;
}

function renderFinlandDay(date, todayKey) {
    const key = toDateKey(date);
    const day = getFinlandDay(key);
    const trip = getFinlandTrip(key);
    // 여행 줄도 시각순으로 끼워 넣음 (같은 시각이면 그날 일정 먼저)
    const items = trip
        ? [...day.items, trip.item].sort((a, b) => timeOrder(a.time).localeCompare(timeOrder(b.time)))
        : day.items;
    const visits = placeVisitCounts(todayKey);
    const isWeekend = date.getDay() === 0 || date.getDay() === 6;
    const isToday = key === todayKey;

    const title = [day.title, trip && trip.title].filter(Boolean).join(' · ') || (items.length ? `일정 ${items.length}개` : '')
        || '<span class="font-normal text-gray-400">일정 없음</span>';
    const todayBadge = isToday ? ' <span class="ml-1 text-[10px] font-bold text-white bg-red-500 px-1.5 py-0.5 rounded">오늘</span>' : '';
    const movedBadge = day.movedFrom ? ` <span class="ml-1 text-[10px] font-bold text-violet-700 bg-violet-100 dark:text-violet-300 dark:bg-violet-900/40 px-1.5 py-0.5 rounded">🔄 ${formatShortDate(parseDate(day.movedFrom))} 일정</span>` : '';
    const canPlan = !trip || trip.canPlan;
    const actions = !canPlan && !day.movedFrom ? '' : `
        <div class="flex justify-end gap-2 mt-3">
            ${day.movedFrom ? `<button type="button" data-swap-reset="${key}" class="${SWAP_BUTTON} border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-nordic-800">↩ 원래대로</button>` : ''}
            ${canPlan ? `<button type="button" data-plan-open="${key}" class="${SWAP_BUTTON} border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/30">＋ 일정 추가</button>` : ''}
            ${trip ? '' : `<button type="button" data-swap-open="${key}" class="${SWAP_BUTTON} border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-900/30">🔄 다른 날과 바꾸기</button>`}
        </div>`;
    const body = items.length
        ? `<div data-timeline-date="${key}" class="relative border-l-2 border-dashed border-gray-200 dark:border-gray-700 ml-1.5 mt-2 mb-2 space-y-6">
               ${items.map(item => renderFinlandItem(item, visits)).join('')}
           </div>`
        : `<p class="text-xs text-gray-400 py-2 text-center">아직 등록된 일정이 없어요.</p>`;
    const badgeClass = isWeekend
        ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300'
        : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';

    // 카드 안의 한 행 (행 사이는 구분선, 마지막 행은 구분선 없음)
    return `
        <details data-date="${key}"${isToday ? ' open' : ''} class="group border-b border-gray-200 dark:border-gray-700 last:border-0">
            <summary class="flex justify-between items-center px-4 py-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden hover:bg-gray-50 dark:hover:bg-nordic-800 transition-colors">
                <div class="flex items-center gap-3">
                    <span class="${badgeClass} w-16 text-center text-xs font-bold py-1 rounded-md">${formatShortDate(date)}</span>
                    <h4 class="text-sm font-bold text-gray-800 dark:text-gray-200">${title}${todayBadge}${movedBadge}${renderSpecialBadge(SPECIAL_DAYS[key])}</h4>
                </div>
                <span class="text-gray-400 text-xs transition-transform duration-300 group-open:rotate-180">▼</span>
            </summary>
            <div class="px-4 pb-4">
                ${body}
                ${actions}
            </div>
        </details>`;
}

// '＋ 일정 추가' 팝업 내용: 장소 추천 목록(data/tampere_places.js, 방문 횟수 표시) + 시간/제목/메모
const PLAN_INPUT = 'w-full min-w-0 text-base sm:text-sm p-2 bg-white dark:bg-nordic-950 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none';
function renderPlanForm() {
    const visits = placeVisitCounts();
    // 분류 순서는 TAMPERE_CATEGORIES대로, 거기 없는 category 값은 뒤에 그 이름 그대로 붙임
    const used = new Set(TAMPERE_PLACES.map(place => place.category || '기타'));
    const categories = [
        ...TAMPERE_CATEGORIES.filter(c => used.has(c.key)),
        ...[...used].filter(key => !TAMPERE_CATEGORIES.some(c => c.key === key)).map(key => ({ key, icon: '📍', name: key }))
    ];
    const list = TAMPERE_PLACES.length ? categories.map(({ key, icon, name }) => `
        <p data-plan-category class="mt-2 first:mt-0 mb-1 px-1 text-xs font-bold text-gray-400">${icon} ${name}</p>
        ${TAMPERE_PLACES.filter(place => (place.category || '기타') === key).map(place => `
            <button type="button" data-plan-place="${place.id}" data-search="${escapeMealText(`${place.name} ${key} ${name} ${place.desc || ''} ${place.tip || ''} ${place.map || ''}`.toLowerCase())}" data-category="${key}" aria-pressed="false"
                class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left hover:bg-gray-50 dark:hover:bg-nordic-800 aria-pressed:bg-emerald-50 aria-pressed:ring-1 aria-pressed:ring-emerald-400 dark:aria-pressed:bg-emerald-900/30">
                <span class="text-lg flex-shrink-0">${place.icon || '📍'}</span>
                <span class="flex-1 min-w-0">
                    <span class="block text-sm font-bold text-gray-800 dark:text-gray-100 truncate">${place.name}</span>
                    ${place.desc ? `<span class="block text-xs text-gray-500 dark:text-gray-400 truncate">${place.desc}</span>` : ''}
                    ${place.warn ? `<span class="block text-[11px] font-bold text-amber-600 dark:text-amber-400 truncate">⚠️ ${place.warn}</span>` : ''}
                </span>
                ${visits[place.id] ? `<span class="flex-shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">✔ ${visits[place.id]}회 방문</span>` : ''}
            </button>`).join('')}`).join('')
        : '<p class="px-1 py-3 text-sm text-gray-400 text-center">data/tampere_places.js에 장소를 넣으면 여기서 고를 수 있어요.</p>';

    // 지도 위 분류 칩: 고르면 지도 핀과 목록이 같이 걸러짐 (app.js 12-3)
    const chips = [{ key: '', icon: '', name: '전체' }, ...categories].map(({ key, icon, name }) => `
        <button type="button" data-plan-filter="${key}" aria-pressed="${key === ''}" aria-label="${name}" class="flex-shrink-0 px-2.5 py-1 rounded-full text-xs font-bold border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 aria-pressed:bg-emerald-600 aria-pressed:border-emerald-600 aria-pressed:text-white">${icon} ${key || name}</button>`).join('');
    const mapBox = TAMPERE_PLACES.some(place => place.coords) ? `
                <div data-plan-chips class="flex gap-1.5 overflow-x-auto hide-scrollbar mb-2">${chips}</div>
                <div data-plan-map-box class="relative h-52 mb-2 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700"><div id="plan-map" class="absolute inset-0 z-0"></div></div>` : '';

    return `
        <form data-plan-form class="flex flex-col gap-3">
            <div>
                <div class="flex items-center justify-between mb-1.5">
                    <p class="text-xs font-bold text-gray-500 dark:text-gray-400">📍 장소 추천에서 고르기 (선택)</p>
                    ${TAMPERE_PLACES.length > 5 ? `<input data-plan-search type="search" placeholder="검색" class="w-28 text-base sm:text-xs px-2 py-1 bg-gray-50 dark:bg-nordic-950 border border-gray-200 dark:border-gray-700 rounded-md outline-none">` : ''}
                </div>
                ${mapBox}
                <div data-plan-list class="relative max-h-[30vh] overflow-y-auto overscroll-contain rounded-xl border border-gray-100 dark:border-gray-800 p-1.5">${list}</div>
            </div>
            <input type="hidden" name="place">
            <div class="grid grid-cols-[6.5rem_1fr] gap-2">
                <input name="time" type="time" aria-label="시간" class="${PLAN_INPUT}">
                <input name="title" maxlength="40" placeholder="제목 (장소를 고르면 자동)" aria-label="제목" class="${PLAN_INPUT}">
            </div>
            <input name="desc" maxlength="80" placeholder="메모 (선택)" aria-label="메모" class="${PLAN_INPUT}">
            <button type="submit" class="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold">일정 추가</button>
        </form>`;
}

// '다른 날과 바꾸기' 팝업의 날짜 목록 (주차별, 여행 가는 날은 배지로 표시)
function renderSwapPicker(fromKey) {
    const trips = {};
    TODAY_TRIPS.forEach(trip => trip.days.forEach(day => { trips[dateKeyOfTitle(day.title)] = `${trip.icon} ${trip.name}`; }));
    trips[dateKeyOfTitle(COPENHAGEN_DAY.title)] = '🇩🇰 코펜하겐';
    const dayTitle = (day) => day.title || (day.items && day.items.length ? `일정 ${day.items.length}개` : '');

    const weeks = FINLAND_WEEKS.map(week => `
        <p class="mt-3 first:mt-0 mb-1 px-1 text-xs font-bold text-gray-400">${week.label}</p>
        ${getDatesInRange(week.start, week.end).map(date => {
            const key = toDateKey(date);
            const day = getFinlandDay(key);
            const title = dayTitle(day);
            const self = key === fromKey;
            const fixed = !self && !!trips[key]; // 외부 여행 날은 고정
            return `
                <button type="button" ${self ? 'disabled data-swap-self' : fixed ? 'disabled' : `data-swap-to="${key}"`} class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm ${self ? 'bg-violet-50 dark:bg-violet-900/30 ring-1 ring-violet-300 dark:ring-violet-700' : fixed ? 'opacity-40' : 'hover:bg-gray-50 dark:hover:bg-nordic-800'}">
                    <span class="w-16 flex-shrink-0 text-xs font-bold text-gray-500 dark:text-gray-400">${formatShortDate(date)}</span>
                    <span class="flex-1 min-w-0 truncate ${title ? 'text-gray-800 dark:text-gray-200' : 'text-gray-400'}">${title || '일정 없음'}${day.movedFrom ? ' <span class="text-[10px] text-violet-500">🔄</span>' : ''}</span>
                    ${trips[key] ? `<span class="flex-shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-100 dark:bg-nordic-800 text-gray-500 dark:text-gray-400">${trips[key]}</span>` : ''}
                    ${self ? '<span class="flex-shrink-0 text-[10px] font-bold text-violet-600 dark:text-violet-300">이 날</span>' : ''}
                </button>`;
        }).join('')}`).join('');

    const swapped = Object.keys(finlandSwaps).length;
    return `
        ${weeks}
        ${swapped ? `<button type="button" data-swap-reset-all class="mt-4 w-full py-2 rounded-lg text-sm font-bold text-gray-500 dark:text-gray-400 border border-dashed border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-nordic-800">↩ 바꾼 날짜 모두 원래대로 (${swapped}일)</button>` : ''}`;
}

function renderFinlandWeeks(weeks) {
    const todayKey = toDateKey(new Date());
    // 오늘이 속한 주차를 먼저 보여주고, 여행 기간이 아니면 1주차
    const activeIndex = Math.max(0, weeks.findIndex(w => todayKey >= w.start && todayKey <= w.end));

    const tabs = weeks.map((week, i) => `
        <button type="button" data-week="${i}" class="${WEEK_TAB_BASE} ${i === activeIndex ? WEEK_TAB_ACTIVE : WEEK_TAB_INACTIVE}">
            ${week.label}
            <span class="block text-[10px] font-medium opacity-80">${formatMonthDay(parseDate(week.start))} ~ ${formatMonthDay(parseDate(week.end))}</span>
            ${week.trip ? `<span class="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300">${TRIP_PLACES[week.trip].icon} ${TRIP_PLACES[week.trip].name}</span>` : ''}
        </button>`).join('');

    const panels = weeks.map((week, i) => `
        <div class="week-panel" data-week="${i}"${i === activeIndex ? '' : ' hidden'}>
            ${getDatesInRange(week.start, week.end).map(date => renderFinlandDay(date, todayKey)).join('')}
        </div>`).join('');

    return `
        <div class="bg-white dark:bg-nordic-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div class="flex overflow-x-auto hide-scrollbar border-b border-gray-200 dark:border-gray-700">
                ${tabs}
            </div>
            ${panels}
        </div>`;
}

// 여행지 키('england' 등)로 그 여행이 있는 주차 찾기 (없으면 undefined)
const findTripWeek = (tripKey) => FINLAND_WEEKS.find(week => week.trip === tripKey);

// 메인 환율 배너에 유로와 함께 보여줄 통화: 아직 끝나지 않은 가장 가까운 여행의 통화
// (data/finland.js의 TRIP_PLACES until: 앞 여행이 끝난 다음 날부터 그 여행이 끝나는 날까지 → 여행 전부터 미리 보여 줌)
// 모든 여행이 끝난 뒤에는 마지막 여행의 통화
function getFeaturedCurrencies(dateKey = toDateKey(new Date())) {
    const trips = Object.values(TRIP_PLACES)
        .filter(place => place.currency && place.currency !== 'EUR' && place.until)
        .sort((a, b) => a.until.localeCompare(b.until));
    if (!trips.length) return ['GBP'];
    const next = trips.find(place => dateKey <= place.until) || trips[trips.length - 1];
    return [next.currency];
}

// 메인 지도 아래 주차별 경로 칩 (헬싱키 → 탐페레 거점 → 주차별 여행지 → 주차 미정)
// 장소 버튼의 data-place 키로 app.js가 지도를 이동시킴 (좌표가 없는 곳은 버튼 대신 글자로만 표시)
const ROUTE_CHIP_ACTIVE = ['bg-blue-600', 'text-white'];

function getRouteGroups() {
    const place = (key, icon, name, hasCoords = true) => ({ key, icon, name, hasCoords });
    const tripPlace = (key) => place(key, TRIP_PLACES[key].icon, TRIP_PLACES[key].name, !!TRIP_PLACES[key].coords);
    const children = (key) => Object.keys(TRIP_PLACES).filter(k => TRIP_PLACES[k].from === key);

    const groups = [
        { label: HELSINKI_WEEK_LABEL, places: [place('helsinki', '🏙️', '헬싱키')] },
        { label: '거점', places: [place('tampere', '🇫🇮', '탐페레')] },
        ...FINLAND_WEEKS.filter(week => week.trip).map(week => ({
            label: week.label,
            places: [week.trip, ...children(week.trip)].map(tripPlace)
        }))
    ];
    // 어느 주차에도 없고 다른 여행지에서 이어지지도 않는 곳
    const assigned = new Set(groups.flatMap(group => group.places.map(p => p.key)));
    const unassigned = Object.keys(TRIP_PLACES).filter(key => !assigned.has(key) && !TRIP_PLACES[key].from);
    if (unassigned.length) groups.push({ label: '미정', places: unassigned.map(tripPlace) });
    return groups;
}

function renderRouteChips() {
    const allButton = `<button type="button" data-place="all" class="route-place flex-shrink-0 px-3 py-1.5 rounded-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-nordic-900 shadow-sm text-xs font-bold text-gray-700 dark:text-gray-200 transition-colors">🗺️ 전체</button>`;
    const groups = getRouteGroups().map(group => `
        <div class="flex-shrink-0 flex items-center gap-0.5 pl-3 pr-1 py-1 rounded-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-nordic-900 shadow-sm">
            <span class="text-[10px] font-bold text-gray-400 mr-1">${group.label}</span>
            ${group.places.map(p => p.hasCoords
                ? `<button type="button" data-place="${p.key}" class="route-place px-2 py-0.5 rounded-full text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-nordic-800 transition-colors">${p.icon} ${p.name}</button>`
                : `<span class="px-2 py-0.5 text-xs font-bold text-gray-400">${p.icon} ${p.name}</span>`).join('')}
        </div>`).join('');
    return allButton + groups;
}

// 11-1. 요리 탭 (오늘 뭐 먹지?) - 데이터는 data/meals.js, 상태 관리와 버튼 동작은 app.js 16번
// 버튼은 data-meal-action(pick/next/confirm/reset/eaten), data-meal-time, data-meal-category, data-meal-delete, data-meal-month, data-meal-day로 구분
// 흐름: 끼니 선택 → 종류 선택(대기 카드) → 🎲 추천 받기(이름이 돌아가다 멈춤) → 이걸로! → 재료/레시피/보관법 → 다 먹었어요
const MEAL_DIFFICULTY = { 1: '쉬움', 2: '보통', 3: '어려움' };
const MEAL_BUTTON = 'flex-1 py-3 rounded-xl text-sm font-bold transition-colors';
const MEAL_BUTTON_MAIN = `${MEAL_BUTTON} bg-amber-500 hover:bg-amber-600 text-white shadow-sm`;
const MEAL_BUTTON_SUB = `${MEAL_BUTTON} border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-nordic-800`;
const MEAL_CARD = 'bg-white dark:bg-nordic-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800';
const findMealCategory = (key) => [...MEAL_CATEGORIES, ...MEAL_EXTRA_TYPES].find(c => c.key === key) || { name: '기타', icon: '🍽️' };
const findMealTime = (key) => MEAL_TIMES.find(t => t.key === key);
// 그 끼니에 어울리는 메뉴인지 (times가 없으면 모든 끼니)
const mealFitsTime = (meal, time) => !meal.times || meal.times.includes(time);
// 직접 적은 메뉴 이름을 화면에 넣을 때 HTML로 해석되지 않게
const escapeMealText = (text) => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 끼니 선택 (아침/점심/저녁 세 칸)
function renderMealTimeTabs(active) {
    return `
        <div class="grid grid-cols-3 gap-1 p-1 rounded-xl bg-gray-100 dark:bg-nordic-900 border border-gray-200 dark:border-gray-800">
            ${MEAL_TIMES.map(t => `
                <button type="button" data-meal-time="${t.key}" class="py-2 rounded-lg text-sm font-bold transition-colors ${t.key === active
                    ? 'bg-white dark:bg-nordic-800 text-amber-700 dark:text-amber-400 shadow-sm'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}">${t.icon} ${t.name}</button>`).join('')}
        </div>`;
}

// 종류 버튼 (고른 끼니에 메뉴가 하나도 없는 종류는 숨김)
function renderMealCategoryChips(active, time) {
    const categories = MEAL_CATEGORIES.filter(c => MEALS.some(meal => meal.category === c.key && mealFitsTime(meal, time)));
    const chip = (key, label) => `
        <button type="button" data-meal-category="${key}" class="px-3.5 py-2 rounded-full text-sm font-bold border transition-colors ${key === active
            ? 'bg-amber-500 border-amber-500 text-white'
            : 'bg-white dark:bg-nordic-900 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-amber-400'}">${label}</button>`;
    return chip('all', '📋 전체') + categories.map(c => chip(c.key, `${c.icon} ${c.name}`)).join('');
}

// 난이도 · 시간 · 칼로리 (★ 개수 = 난이도)
function renderMealStats(meal) {
    const stars = '★'.repeat(meal.difficulty) + '☆'.repeat(3 - meal.difficulty);
    // servings: 숫자면 'N인분', 글자면 그대로 ('5회분', '5개분')
    const servings = typeof meal.servings === 'string' ? ` · ${meal.servings}` : meal.servings > 1 ? ` · ${meal.servings}인분` : '';
    return `
        <div class="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
            <span><span class="text-amber-500">${stars}</span> ${MEAL_DIFFICULTY[meal.difficulty]}</span>
            <span>⏱️ ${meal.minutes}분</span>
            <span>🔥 약 ${meal.kcal}kcal${servings}</span>
        </div>`;
}

// 예시 사진 띠 (사진이 없거나 못 불러오면 뒤에 깔린 아이콘이 보임)
// image는 images/meals 폴더 안 파일 이름 ('/'가 들어 있으면 그 경로 그대로)
const mealImageSrc = (image) => image.includes('/') ? image : `images/meals/${image}`;
function renderMealPhoto(meal, icon, heightClass) {
    return `
        <div class="relative ${heightClass} bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center text-6xl overflow-hidden">
            <span>${icon}</span>
            ${meal.image ? `<img src="${mealImageSrc(meal.image)}" onerror="this.remove()" alt="" class="absolute inset-0 w-full h-full object-cover animate-[fadeIn_0.3s_ease-out]">` : ''}
        </div>`;
}

// 곁들이면 좋은 것 (칩 목록)
function renderMealSides(meal) {
    return (meal.sides || []).map(side => `<span class="inline-block px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 text-xs font-medium">${side}</span>`).join(' ');
}

// 남은 음식 보관법 상자
function renderMealStorage(meal) {
    return meal.storage ? `
        <div class="px-4 py-3 rounded-lg bg-sky-50 dark:bg-sky-900/20 border border-sky-100 dark:border-sky-900 text-left">
            <p class="font-bold text-sm text-sky-800 dark:text-sky-300 mb-1">🧊 남으면 이렇게 보관</p>
            <p class="text-sm text-gray-600 dark:text-gray-300">${meal.storage}</p>
        </div>` : '';
}

// 내 재료 (요리 탭 오른쪽 위 🧊 냉장고 버튼 → 팝업, 목록은 app.js가 기기에 저장 'meal:pantry')
// 레시피 재료 이름을 읽는 규칙 (data/meals.js의 ingredients[].name):
//   '(선택)'이 붙으면 없어도 됨 / 'A (또는 B)', 'A나 B', 'A이나 B'는 둘 중 하나만 있으면 됨
//   'A, B'는 둘 다 필요 / 그 밖의 괄호 '(병)', '(플레인)' 같은 건 설명이라 무시
// 내 재료와 비교: 띄어쓰기 무시, 한쪽 이름이 다른 쪽에 들어 있으면 같은 재료로 침 ('연어' ↔ '연어 필레', '호밀빵' ↔ '빵')
const MEAL_ALWAYS_HAVE = ['물']; // 등록 안 해도 있다고 치는 재료
// 같은 재료의 다른 이름 묶음 (첫 번째 이름으로 바꿔서 비교 → '달걀'을 넣어도 '계란' 레시피에 있음으로 나옴)
// 띄어쓰기는 무시하므로 '다진 고기'도 '다진고기'로 묶임. 묶음을 늘리려면 [대표 이름, 다른 이름들...]을 추가
const MEAL_INGREDIENT_GROUPS = [
    ['계란', '달걀'],
    ['다진고기', '다짐육']
];
const normalizeIngredient = (text) => MEAL_INGREDIENT_GROUPS.reduce(
    (s, [main, ...others]) => others.reduce((t, other) => t.split(other).join(main), s),
    String(text).replace(/\s+/g, '').toLowerCase());
function parseIngredient(name) {
    const optional = name.includes('(선택)');
    const alternatives = [];
    const rest = name.replace(/\(선택\)/g, '')
        .replace(/\(또는 ([^)]+)\)/g, (_, alt) => { alternatives.push(alt.trim()); return ''; })
        .replace(/\([^)]*\)/g, '');
    const groups = rest.split(',').map(part => part.trim()).filter(Boolean)
        .map(part => part.split(/(?:이나|나) /).map(word => word.trim()).filter(Boolean));
    if (alternatives.length && groups.length) groups[groups.length - 1].push(...alternatives);
    return { optional, groups }; // groups: 모두 필요, 각 group 안에서는 하나만 있으면 됨
}
const pantryHas = (word, pantry) => {
    const w = normalizeIngredient(word);
    return MEAL_ALWAYS_HAVE.includes(w) || pantry.some(item => { const p = normalizeIngredient(item); return p && (w.includes(p) || p.includes(w)); });
};
const ingredientInPantry = (item, pantry) => parseIngredient(item.name).groups.every(group => group.some(word => pantryHas(word, pantry)));
// 메뉴 하나의 재료 상태: have/need = 꼭 필요한 재료 중 있는 수/전체 수, ready = 지금 바로 가능
function mealPantryStatus(meal, pantry) {
    const required = meal.ingredients.filter(item => !parseIngredient(item.name).optional);
    const missing = required.filter(item => !ingredientInPantry(item, pantry)).map(item => item.name);
    return { have: required.length - missing.length, need: required.length, ready: !missing.length, missing };
}
// 재료 후보 (모든 레시피의 재료 이름, 많은 레시피에 쓰이는 순서 → 같으면 가나다순)
// 입력칸 자동완성과 🧊 팝업의 '빠르게 넣기' 버튼에 씀
const MEAL_INGREDIENT_WORDS = (() => {
    const counts = {};
    // 묶음 재료(계란/달걀 등)는 대표 이름 하나로만 ('달걀' → '계란')
    const display = (word) => { const n = normalizeIngredient(word); return MEAL_INGREDIENT_GROUPS.some(([main]) => main === n) ? n : word; };
    MEALS.forEach(meal => new Set(meal.ingredients.flatMap(item => parseIngredient(item.name).groups.flat()).map(display))
        .forEach(word => { counts[word] = (counts[word] || 0) + 1; }));
    return Object.keys(counts).filter(word => !MEAL_ALWAYS_HAVE.includes(word))
        .sort((a, b) => counts[b] - counts[a] || a.localeCompare(b, 'ko'));
})();
const MEAL_SUGGEST_FIRST = 20; // '빠르게 넣기'에 처음 보이는 버튼 수 (나머지는 '전체 보기')

// 🧊 냉장고 팝업 내용 (readyMeals: 지금 끼니에서 바로 만들 수 있는 메뉴 → 누르면 그 메뉴 소개 카드로)
// showAll: '빠르게 넣기' 후보를 전부 펼쳤는지 / 입력칸에 글자를 치면 app.js가 그 글자가 든 후보만 남김
function renderMealPantry(pantry, readyMeals, time, showAll) {
    const chips = pantry.map((item, i) => `
        <span class="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 text-sm font-medium">
            ${escapeMealText(item)}
            <button type="button" data-pantry-remove="${i}" aria-label="${escapeMealText(item)} 지우기" class="w-6 h-6 rounded-full hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400">✕</button>
        </span>`).join('');
    const ready = !pantry.length ? ''
        : readyMeals.length ? `
            <div class="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900">
                <p class="text-xs font-bold text-emerald-700 dark:text-emerald-300 mb-2">✅ ${findMealTime(time).name}으로 바로 만들 수 있어요 · ${readyMeals.length}개</p>
                <div class="flex flex-wrap gap-1.5">${readyMeals.map(meal => `<button type="button" data-pantry-meal="${escapeMealText(meal.name)}" class="px-2.5 py-1 rounded-full bg-white dark:bg-nordic-900 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-gray-700 dark:text-gray-200 hover:border-emerald-500">${findMealCategory(meal.category).icon} ${meal.name}</button>`).join('')}</div>
            </div>`
        : `<p class="mb-4 text-xs text-gray-500 dark:text-gray-400">지금 재료로 바로 만들 수 있는 ${findMealTime(time).name} 메뉴는 아직 없어요. 목록에서 🧺 숫자가 큰 메뉴부터 보세요.</p>`;
    // 빠르게 넣기: 아직 없는 재료만 (이미 있는 걸로 계산되는 이름도 뺌, 예: '달걀'이 있으면 '계란' 후보 숨김)
    const suggestions = MEAL_INGREDIENT_WORDS.filter(word => !pantryHas(word, pantry));
    const suggestButtons = suggestions.map((word, i) => `
        <button type="button" data-pantry-suggest="${escapeMealText(word)}"${i >= MEAL_SUGGEST_FIRST ? ' data-suggest-extra' : ''}${i >= MEAL_SUGGEST_FIRST && !showAll ? ' hidden' : ''} class="px-2.5 py-1 rounded-full border border-dashed border-gray-300 dark:border-gray-600 text-sm text-gray-600 dark:text-gray-300 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors">+ ${escapeMealText(word)}</button>`).join('');
    const moreButton = suggestions.length > MEAL_SUGGEST_FIRST
        ? `<button type="button" data-suggest-more class="px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400 underline">${showAll ? '접기' : `전체 보기 (${suggestions.length}개)`}</button>` : '';
    return `
        ${ready}
        ${pantry.length ? `
            <p class="text-xs font-bold text-gray-500 dark:text-gray-400 mb-2">들어 있는 재료 ${pantry.length}개</p>
            <div class="flex flex-wrap gap-1.5">${chips}</div>
            <div class="flex justify-between items-center gap-2 mt-3 text-[11px] text-gray-400">
                <span>물은 늘 있다고 쳐요</span>
                <button type="button" data-pantry-clear class="underline hover:text-red-500 whitespace-nowrap">전부 지우기</button>
            </div>` : '<p class="text-xs text-gray-400">아직 넣은 재료가 없어요. 아래 버튼을 누르거나 직접 적어서 넣어 주세요.</p>'}
        <div class="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
            <form data-pantry-add class="flex gap-2 mb-3">
                <input name="ingredient" list="meal-ingredient-words" autocomplete="off" enterkeyhint="done" placeholder="직접 적기 · 적으면 아래 버튼도 걸러져요" class="flex-1 min-w-0 text-base sm:text-sm p-2 bg-gray-50 dark:bg-nordic-950 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none">
                <button type="submit" class="px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold">추가</button>
            </form>
            <datalist id="meal-ingredient-words">${MEAL_INGREDIENT_WORDS.map(word => `<option value="${word}"></option>`).join('')}</datalist>
            ${suggestions.length ? `
                <p class="text-xs font-bold text-gray-500 dark:text-gray-400 mb-2">빠르게 넣기 <span class="font-normal text-gray-400">· 레시피에 많이 쓰이는 순서</span></p>
                <div class="flex flex-wrap gap-1.5">${suggestButtons}${moreButton}</div>
                <p data-suggest-empty hidden class="text-xs text-gray-400">맞는 후보가 없어요. 추가를 누르면 적은 이름 그대로 들어가요.</p>` : ''}
        </div>`;
}

// 메뉴 목록: 버튼을 눌러 직접 고르거나, 맨 아래 🎲 버튼으로 랜덤 (불이 버튼을 따라 돌다 멈추는 건 app.js)
// meals: 지금 끼니 + 종류에 맞는 메뉴 (data-meal-choose = 이 배열의 번호), selected: 고른 메뉴 / eaten: 방금 먹은 메뉴 (기록 완료 문구 + 보관법)
function renderMealList(meals, selected, eaten, time, pantry) {
    const done = eaten ? `
        <div class="text-center mb-4">
            <p class="text-sm font-bold text-emerald-600 dark:text-emerald-400 mb-3">${eaten.notice}</p>
            ${eaten.meal.storage ? renderMealStorage(eaten.meal) : ''}
        </div>` : '';
    // 재료를 등록했으면: 바로 만들 수 있는 메뉴는 초록 테두리 + ✅, 나머지는 🧺 있는 수/필요한 수
    const items = meals.map((meal, i) => {
        const status = pantry.length ? mealPantryStatus(meal, pantry) : null;
        const badge = !status ? ''
            : status.ready ? '<span class="block mt-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">✅ 지금 바로 가능</span>'
            : `<span class="block mt-1 text-[11px] text-gray-400 dark:text-gray-500">🧺 재료 ${status.have}/${status.need}</span>`;
        return `
        <button type="button" data-meal-choose="${i}" class="meal-choice${meal === selected ? ' meal-picked' : ''} text-left px-3 py-2.5 rounded-xl border ${status && status.ready ? 'border-emerald-400 dark:border-emerald-600 bg-emerald-50/60 dark:bg-emerald-900/20' : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-nordic-900'} hover:border-amber-400">
            <span class="block text-sm font-bold text-gray-800 dark:text-gray-100 leading-snug">${findMealCategory(meal.category).icon} ${meal.name}</span>
            <span class="block text-[11px] italic text-gray-400 dark:text-gray-500 truncate">${meal.fi || ''}</span>
            ${badge}
        </button>`;
    }).join('');
    return `
        <div class="${MEAL_CARD} p-4">
            ${done}
            <p class="text-xs text-gray-400 mb-3">${findMealTime(time).icon} ${findMealTime(time).name} 메뉴 ${meals.length}개 · 눌러서 보거나 🎲로 골라 달라고 하세요</p>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${items}</div>
            <button type="button" data-meal-action="random"${meals.length < 2 ? ' disabled' : ''} class="${MEAL_BUTTON_MAIN} w-full mt-4 disabled:opacity-40 disabled:cursor-not-allowed">🎲 랜덤으로 골라 줘</button>
        </div>`;
}

// 고른 메뉴 소개 카드 (목록 아래에 뜸 → ✅ 이걸로! 하면 레시피로)
function renderMealPick(meal, pantry) {
    const category = findMealCategory(meal.category);
    const status = pantry.length ? mealPantryStatus(meal, pantry) : null;
    const pantryLine = !status ? ''
        : status.ready ? '<p class="mt-4 text-sm font-bold text-emerald-600 dark:text-emerald-400">✅ 가진 재료로 바로 만들 수 있어요</p>'
        : `<p class="mt-4 text-xs text-gray-500 dark:text-gray-400">🧺 재료 ${status.have}/${status.need} · <span class="font-bold text-red-500 dark:text-red-400">없는 것:</span> ${status.missing.join(', ')}</p>`;
    return `
        <div id="meal-pick" class="${MEAL_CARD} overflow-hidden text-center mt-3 animate-[fadeIn_0.3s_ease-out] scroll-mb-24">
            ${renderMealPhoto(meal, category.icon, 'h-40')}
            <div class="p-6">
            <span class="inline-block text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 mb-3">${category.icon} ${category.name}</span>
            <h3 class="text-2xl font-black text-gray-800 dark:text-gray-100 mb-1">${meal.name}</h3>
            ${meal.fi ? `<p class="text-sm italic text-amber-700/80 dark:text-amber-400/80 mb-2">🇫🇮 ${meal.fi}</p>` : ''}
            <p class="text-sm text-gray-500 dark:text-gray-400 mb-4">${meal.desc}</p>
            ${renderMealStats(meal)}
            ${meal.sides ? `<p class="mt-3 text-xs text-gray-400">🥗 곁들이면 좋아요</p><div class="mt-1.5 flex flex-wrap justify-center gap-1">${renderMealSides(meal)}</div>` : ''}
            ${pantryLine}
            <div class="flex gap-2 mt-6">
                <button type="button" data-meal-action="close" class="${MEAL_BUTTON_SUB}">닫기</button>
                <button type="button" data-meal-action="confirm" class="${MEAL_BUTTON_MAIN}">✅ 이걸로!</button>
            </div>
            </div>
        </div>`;
}

// 확정한 메뉴: 재료 체크리스트 + 레시피 (재료 체크는 app.js가 기기에 저장, 취소선은 CSS peer로 처리)
function renderMealRecipe(meal, checked, time, pantry) {
    // 내 재료에 있는 건 🧺 있음 표시 (체크는 그대로 직접)
    const owned = (item) => pantry.length && ingredientInPantry(item, pantry) ? ' <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">🧺 있음</span>' : '';
    const ingredients = meal.ingredients.map((item, i) => `
        <label class="flex items-start gap-3 cursor-pointer py-1">
            <input type="checkbox" data-meal-ingredient="${i}"${checked.includes(i) ? ' checked' : ''} class="peer w-4 h-4 mt-0.5 accent-amber-600">
            <span class="flex-1 text-sm text-gray-700 dark:text-gray-200 peer-checked:line-through peer-checked:opacity-50">
                ${item.name} <span class="text-gray-400">${item.amount}</span>${owned(item)}
                ${item.fi ? `<span class="block text-[11px] text-gray-400 dark:text-gray-500">🇫🇮 ${item.fi}</span>` : ''}
            </span>
        </label>`).join('');
    const steps = meal.steps.map((step, i) => `
        <li class="flex gap-3">
            <span class="flex-shrink-0 w-6 h-6 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 text-xs font-bold flex items-center justify-center">${i + 1}</span>
            <p class="text-sm text-gray-700 dark:text-gray-200 pt-0.5">${step}</p>
        </li>`).join('');
    return `
        <div class="${MEAL_CARD} overflow-hidden animate-[fadeIn_0.3s_ease-out]">
            ${meal.image ? renderMealPhoto(meal, findMealCategory(meal.category).icon, 'h-48') : ''}
            <div class="p-5 text-center border-b border-gray-100 dark:border-gray-800 bg-amber-50/60 dark:bg-amber-900/10">
                <p class="text-xs font-bold text-amber-700 dark:text-amber-400 mb-1">${time ? `${findMealTime(time).icon} 오늘의 ${findMealTime(time).name}` : '오늘의 요리'}</p>
                <h3 class="text-xl font-black text-gray-800 dark:text-gray-100 mb-2">${findMealCategory(meal.category).icon} ${meal.name}</h3>
                ${meal.fi ? `<p class="text-sm italic text-amber-700/80 dark:text-amber-400/80 -mt-1 mb-2">🇫🇮 ${meal.fi}</p>` : ''}
                ${renderMealStats(meal)}
            </div>
            <div class="p-5">
                <h4 class="font-bold text-sm mb-2 text-gray-800 dark:text-gray-200">🛒 재료 <span class="text-xs font-normal text-gray-400">· 준비한 건 체크</span></h4>
                <div class="mb-5">${ingredients}</div>
                ${meal.sides ? `<h4 class="font-bold text-sm mb-2 text-gray-800 dark:text-gray-200">🥗 곁들이면 좋아요</h4><div class="mb-5 flex flex-wrap gap-1">${renderMealSides(meal)}</div>` : ''}
                <h4 class="font-bold text-sm mb-3 text-gray-800 dark:text-gray-200">👩‍🍳 레시피</h4>
                <ol class="space-y-3 mb-5">${steps}</ol>
                ${meal.storage ? `<div class="mb-6">${renderMealStorage(meal)}</div>` : ''}
                <div class="flex gap-2">
                    <button type="button" data-meal-action="reset" class="${MEAL_BUTTON_SUB}">다시 고르기</button>
                    <button type="button" data-meal-action="eaten" class="${MEAL_BUTTON_MAIN}">🍽️ 다 먹었어요</button>
                </div>
            </div>
        </div>`;
}

// 먹은 기록 달력 (한 달씩, 날짜를 누르면 아래에 그날 먹은 메뉴 / 삭제는 log의 원래 순서 번호로)
// month: 그 달 1일 Date, selectedKey: 고른 날짜 ('YYYY-MM-DD' 또는 null)
// time: 직접 추가 칸에 미리 골라 둘 끼니
function renderMealCalendar(log, month, selectedKey, todayKey, time) {
    const year = month.getFullYear();
    const monthPrefix = `${year}-${pad2(month.getMonth() + 1)}`;
    const byDate = {};
    log.forEach((entry, i) => { (byDate[entry.date] = byDate[entry.date] || []).push({ entry, i }); });
    const monthCount = log.filter(entry => entry.date.startsWith(monthPrefix)).length;

    const weekdays = WEEKDAYS.map((w, i) => `<div class="text-center text-[11px] font-bold py-1 ${i === 0 ? 'text-red-400' : i === 6 ? 'text-blue-400' : 'text-gray-400'}">${w}</div>`).join('');
    const blanks = '<div></div>'.repeat(new Date(year, month.getMonth(), 1).getDay());
    const daysInMonth = new Date(year, month.getMonth() + 1, 0).getDate();
    const cells = Array.from({ length: daysInMonth }, (_, d) => {
        const key = `${monthPrefix}-${pad2(d + 1)}`;
        const meals = byDate[key] || [];
        const isSelected = key === selectedKey;
        const state = isSelected ? 'bg-amber-500 text-white font-bold'
            : `text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-nordic-800${key === todayKey ? ' ring-2 ring-inset ring-amber-400' : ''}`;
        return `
            <button type="button" data-meal-day="${key}" class="h-14 flex flex-col items-center pt-1.5 rounded-lg text-xs transition-colors ${state}">
                <span>${d + 1}</span>
                <span class="text-base leading-none mt-0.5">${meals.length ? findMealCategory(meals[0].entry.category).icon : ''}</span>
                ${meals.length > 1 ? `<span class="text-[9px] leading-tight ${isSelected ? '' : 'text-gray-400'}">+${meals.length - 1}</span>` : ''}
            </button>`;
    }).join('');

    // 끼니 순서대로 (끼니가 없는 예전 기록은 맨 뒤)
    const timeOrder = (entry) => { const i = MEAL_TIMES.findIndex(t => t.key === entry.time); return i < 0 ? MEAL_TIMES.length : i; };
    const dayEntries = selectedKey ? [...(byDate[selectedKey] || [])].sort((a, b) => timeOrder(a.entry) - timeOrder(b.entry)) : [];
    const dayRows = dayEntries.map(({ entry, i }) => `
        <div class="flex items-center gap-3 py-2">
            <span class="shrink-0 w-12 text-[11px] font-bold text-amber-700 dark:text-amber-400">${findMealTime(entry.time) ? `${findMealTime(entry.time).icon} ${findMealTime(entry.time).name}` : ''}</span>
            <span class="flex-1 text-sm font-bold text-gray-800 dark:text-gray-200">${findMealCategory(entry.category).icon} ${escapeMealText(entry.name)}</span>
            <button type="button" data-meal-delete="${i}" class="text-gray-300 hover:text-red-500 dark:text-gray-600 text-lg leading-none px-1" aria-label="기록 삭제">×</button>
        </div>`).join('');
    // 고른 날짜에 외식/즉석식품 등을 직접 추가하는 줄 (app.js의 submit 처리)
    const field = 'min-w-0 text-sm p-2 bg-gray-50 dark:bg-nordic-950 border border-gray-200 dark:border-gray-700 rounded-lg outline-none focus:ring-2 focus:ring-amber-400 text-gray-800 dark:text-gray-200';
    const addForm = `
        <form data-meal-add class="mt-2 space-y-2">
            <p class="text-[11px] text-gray-400">사 먹었거나 즉석식품을 먹었다면 직접 추가</p>
            <div class="flex gap-2">
                <select name="time" class="${field} shrink-0">${MEAL_TIMES.map(t => `<option value="${t.key}"${t.key === time ? ' selected' : ''}>${t.icon} ${t.name}</option>`).join('')}</select>
                <select name="type" class="${field} flex-1">${MEAL_EXTRA_TYPES.map(t => `<option value="${t.key}">${t.icon} ${t.name.replace(/ \(.*\)/, '')}</option>`).join('')}</select>
            </div>
            <div class="flex gap-2">
                <input name="name" required maxlength="40" placeholder="예: 버거, 편의점 도시락" class="${field} flex-1">
                <button type="submit" class="shrink-0 px-3 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold">추가</button>
            </div>
        </form>`;
    const dayDetail = !selectedKey ? '<p class="text-xs text-gray-400 text-center py-1">날짜를 누르면 그날 먹은 메뉴가 보이고, 직접 추가할 수도 있어요.</p>'
        : `<p class="text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">${formatShortDate(parseDate(selectedKey))}</p>
           ${dayRows || '<p class="text-xs text-gray-400 py-1">이 날은 기록이 없어요.</p>'}
           ${addForm}`;

    return `
        <div class="${MEAL_CARD} p-4">
            <div class="flex items-center justify-between mb-2">
                <button type="button" data-meal-month="-1" class="w-10 h-10 rounded-full text-2xl leading-none text-gray-500 hover:bg-gray-100 dark:hover:bg-nordic-800" aria-label="이전 달">‹</button>
                <div class="text-center">
                    <p class="font-bold text-gray-800 dark:text-gray-100">${year}년 ${month.getMonth() + 1}월</p>
                    <p class="text-[11px] text-gray-400">${monthCount ? `${monthCount}끼 기록` : '기록 없음'}</p>
                </div>
                <button type="button" data-meal-month="1" class="w-10 h-10 rounded-full text-2xl leading-none text-gray-500 hover:bg-gray-100 dark:hover:bg-nordic-800" aria-label="다음 달">›</button>
            </div>
            <div class="grid grid-cols-7 gap-1">${weekdays}${blanks}${cells}</div>
            <div class="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800">${dayDetail}</div>
        </div>`;
}

// 11-2. 가계부 카테고리별 지출: 한 줄 누적 막대 + 아래 범례 (금액 큰 순서)
// 조각 길이 = 금액 비율 (flex-grow), 조각 사이 2px 틈은 카드 배경이 비쳐 보이게
// 색은 카테고리마다 고정 (순서가 바뀌어도 같은 카테고리는 같은 색)
const EXPENSE_BAR_CATEGORIES = {
    '교통': { icon: '✈️', color: '#3b82f6' },
    '숙박': { icon: '🏠', color: '#f59e0b' },
    '식비': { icon: '🍔', color: '#10b981' },
    '액티비티': { icon: '⚽', color: '#ef4444' },
    '기타': { icon: '🛒', color: '#8b5cf6' }
};
function renderExpenseBars(totals) {
    const total = Object.values(totals).reduce((a, b) => a + b, 0);
    if (!total) return `
        <div class="h-8 rounded-lg bg-gray-100 dark:bg-nordic-800"></div>
        <p class="text-center text-sm text-gray-400 pt-4">아직 지출이 없어요.</p>`;
    const rows = Object.entries(totals).sort((a, b) => b[1] - a[1])
        .map(([name, eur]) => ({ name, eur, share: eur / total * 100, ...EXPENSE_BAR_CATEGORIES[name] }));
    const segments = rows.filter(r => r.eur > 0).map(r => `
        <div title="${r.icon} ${r.name} €${r.eur.toFixed(2)} (${Math.round(r.share)}%)" class="h-full min-w-[4px] flex items-center justify-center overflow-hidden text-xs font-bold text-white" style="flex: ${r.eur} 1 0; background-color: ${r.color}">${r.share >= 12 ? `${Math.round(r.share)}%` : ''}</div>`).join(''); // 넓은 조각에만 % 표시
    const legend = rows.map(r => `
        <div class="flex items-center gap-2.5 text-sm min-w-0 ${r.eur ? '' : 'opacity-40'}">
            <span class="w-3 h-3 rounded-full flex-shrink-0" style="background-color: ${r.color}"></span>
            <span class="font-bold text-gray-700 dark:text-gray-200 whitespace-nowrap">${r.icon} ${r.name}</span>
            <span class="ml-auto text-gray-500 dark:text-gray-400 whitespace-nowrap"><span class="font-bold text-gray-800 dark:text-gray-100">€${r.eur.toFixed(2)}</span> · ${Math.round(r.share)}%</span>
        </div>`).join('');
    return `
        <div class="flex gap-[2px] h-8 rounded-lg overflow-hidden">${segments}</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 mt-5">${legend}</div>`;
}

// 11-3. 추천 영상 (여행 탭·일상 탭 맨 아래, 동작은 app.js 2-3)
// 링크는 구글 시트 '영상' 탭에 저장 (아이폰 단축어 '여행 영상 저장' 또는 아래 붙여넣기 칸으로 추가)
// tab: 단축어가 보낸 글자를 아래 names 중 하나라도 들어 있으면 그 탭으로 (예: '런던', '영국' → 런던 탭)
const VIDEO_TABS = [
    { id: 'tab-finland', label: '일상', names: ['일상', '탐페레'] },
    { id: 'tab-helsinki', label: '헬싱키', names: ['헬싱키'] },
    { id: 'tab-stockholm', label: '스톡홀름', names: ['스톡홀름', '스웨덴', '투르쿠'] },
    { id: 'tab-england', label: '런던', names: ['런던', '영국', '잉글랜드'] },
    { id: 'tab-lapland', label: '북극권', names: ['북극권', '로바니에미', '트롬쇠', '라플란드'] },
    { id: 'tab-return', label: '코펜하겐', names: ['코펜하겐', '덴마크'] }
];
function videoTabOf(tab) {
    const t = String(tab || '').replace(/\s+/g, '');
    const found = VIDEO_TABS.find(v => v.id === t || v.names.some(name => t.includes(name)));
    return found ? found.id : null;
}

// 링크 종류: 유튜브(영상 ID로 썸네일·재생) / 인스타그램 / 그 밖의 링크
function parseVideoUrl(url) {
    let u;
    try { u = new URL(url); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id = null;
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host.endsWith('youtube.com')) id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{6,})/) || [])[1];
    if (id && /^[\w-]{6,}$/.test(id)) return { kind: 'youtube', id, host };
    if (host.endsWith('instagram.com')) {
        // /p/코드, /reel/코드, /reels/코드, /tv/코드 → 공식 퍼가기용 깨끗한 주소 (?igsh= 같은 꼬리표는 버림)
        const m = u.pathname.match(/^\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/);
        const type = m ? (m[1].startsWith('reel') ? 'reel' : m[1]) : null;
        return {
            kind: 'instagram', host, reel: type === 'reel',
            permalink: m ? `https://www.instagram.com/${type}/${m[2]}/` : null
        };
    }
    return { kind: 'link', host };
}

function renderVideoCard(video) {
    const info = parseVideoUrl(video.url);
    if (!info) return '';
    const url = escapeMealText(video.url);
    const memo = video.memo ? escapeMealText(video.memo) : '';
    // text: 아래 줄에 쓸 글 (보통 메모, 메모가 없으면 fallback을 흐리게)
    const footer = (fallback, text = memo) => `
        <div class="p-3 flex items-start gap-2">
            <p class="flex-1 min-w-0 text-sm text-gray-700 dark:text-gray-200 leading-snug">${text || `<span class="text-gray-400">${fallback}</span>`}</p>
            <a href="${url}" target="_blank" rel="noopener" class="flex-shrink-0 text-xs font-bold text-blue-500 hover:underline pt-0.5">열기 ↗</a>
            <button type="button" data-video-delete="${escapeMealText(video.id)}" aria-label="삭제" class="flex-shrink-0 w-6 h-6 -mt-0.5 rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30">✕</button>
        </div>`;
    const card = 'rounded-xl overflow-hidden bg-white dark:bg-nordic-900 border border-gray-200 dark:border-gray-800 shadow-sm';
    if (info.kind === 'youtube') {
        return `
            <div class="${card}">
                <button type="button" data-video-play="${info.id}" class="relative block w-full aspect-video bg-black" aria-label="영상 재생">
                    <img src="https://i.ytimg.com/vi/${info.id}/hqdefault.jpg" loading="lazy" alt="" class="w-full h-full object-cover">
                    <span class="absolute inset-0 flex items-center justify-center"><span class="w-14 h-10 rounded-xl bg-red-600/95 text-white text-lg flex items-center justify-center shadow-lg">▶</span></span>
                </button>
                ${footer('YouTube 영상')}
            </div>`;
    }
    if (info.kind === 'instagram') {
        // 인스타는 겉으로 내용이 안 보여서 메모를 카드 제목처럼 크게 (메모는 저장할 때 필수)
        const kind = `📷 Instagram ${info.reel ? '릴스' : info.permalink ? '게시물' : ''}`.trim();
        const title = memo
            ? `<span class="block text-lg font-bold leading-snug line-clamp-3 break-keep">${memo}</span>`
            : `<span class="block font-bold opacity-80">메모 없음</span>`;
        const gradient = 'flex flex-col items-center justify-center w-full aspect-video px-5 text-center bg-gradient-to-br from-purple-500 via-pink-500 to-amber-400 text-white';
        return `
            <div class="${card}">
                ${info.permalink ? `
                <button type="button" data-insta-load="${escapeMealText(info.permalink)}" data-insta-title="${memo}" class="${gradient}">
                    ${title}
                    <span class="block text-xs opacity-90 mt-2">탭하면 미리보기</span>
                </button>` : `
                <a href="${url}" target="_blank" rel="noopener" class="${gradient}">${title}</a>`}
                ${footer('', `<span class="text-gray-500 dark:text-gray-400">${kind}</span>`)}
            </div>`;
    }
    return `
        <div class="${card}">
            <a href="${url}" target="_blank" rel="noopener" class="flex items-center justify-center gap-2 px-3 aspect-video bg-gray-50 dark:bg-nordic-950 text-sm font-bold text-gray-600 dark:text-gray-300">🔗 ${escapeMealText(info.host)}</a>
            ${footer('링크')}
        </div>`;
}

// state: { hasKey, supported(false = Apps Script 옛 버전), loading }
function renderVideoSection(tab, videos, state) {
    const list = videos.filter(video => parseVideoUrl(video.url)).sort((a, b) => String(b.id).localeCompare(String(a.id))); // 최근 것부터
    const notice = !state.hasKey ? '🔒 가계부 비밀번호를 넣으면 저장한 영상을 불러와요'
        : state.supported === false ? '⚠️ Apps Script를 영상 기능이 들어간 새 버전으로 배포해야 해요'
        : state.loading && !list.length ? '🔄 불러오는 중…' : '';
    const input = 'min-w-0 text-base sm:text-sm p-2 bg-white dark:bg-nordic-950 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none';
    // 가로로 넘겨 보기: 폰은 한 장 + 다음 카드가 살짝 보이게, 넓은 화면은 두 장씩
    const arrow = 'w-7 h-7 rounded-full bg-gray-100 dark:bg-nordic-800 text-gray-600 dark:text-gray-300 text-sm font-bold disabled:opacity-30';
    const controls = list.length > 1 ? `
        <div class="flex items-center gap-1.5 ${list.length === 2 ? 'sm:hidden' : ''}">
            <span data-video-pos class="text-xs text-gray-400 tabular-nums mr-1">1 / ${list.length}</span>
            <button type="button" data-video-scroll="-1" aria-label="이전 영상" class="${arrow}" disabled>‹</button>
            <button type="button" data-video-scroll="1" aria-label="다음 영상" class="${arrow}">›</button>
        </div>` : '';
    const slides = list.map(video => `<div class="snap-start shrink-0 w-[85%] sm:w-[calc(50%-0.375rem)]">${renderVideoCard(video)}</div>`).join('');
    return `
        <div class="mt-4 mb-8">
            <div class="flex items-center justify-between mb-1">
                <h2 class="font-bold">🎬 추천 영상</h2>
                ${controls}
            </div>
            ${notice ? `<p class="text-sm text-gray-500 dark:text-gray-400 mb-3">${notice}</p>` : ''}
            ${list.length ? `<div data-video-scroller class="flex items-start gap-3 overflow-x-auto snap-x snap-mandatory overscroll-x-contain hide-scrollbar pt-1 pb-2 mb-1">${slides}</div>`
                : !notice ? `<p class="text-sm text-gray-400 mb-3">아직 저장한 영상이 없어요.</p>` : ''}
            ${state.hasKey && state.supported !== false ? `
            <form data-video-add="${tab.id}" class="grid grid-cols-[1fr_auto] gap-2">
                <input name="url" type="url" required placeholder="유튜브·인스타 링크 붙여넣기" class="${input}">
                <button type="submit" class="row-span-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold">추가</button>
                <input name="memo" maxlength="80" placeholder="메모 (선택, 예: 버러 마켓 맛집 3곳)" class="${input}">
            </form>` : ''}
        </div>`;
}

// 11-4. 오늘의 일정 팝업 (여행 기간에 앱을 새로 열 때마다, 동작은 app.js 2-4)
// 오늘 날짜가 들어 있는 여행 Day를 모두 찾아 '보러 가기' 버튼과 함께 보여 줌 (하루에 두 곳이면 둘 다)
// 순서: 출국 → 여행(헬싱키·스톡홀름·런던·북극권) → 코펜하겐 → 귀국 → 탐페레 일상
// dest: 일상 탭 여행 첫날 제목에 쓸 행선지 (선택, 없으면 name)
const TODAY_TRIPS = [
    { tabId: 'tab-helsinki', icon: '🏙️', name: '헬싱키', theme: 'blue', days: HELSINKI_DAYS },
    { tabId: 'tab-stockholm', icon: '🇸🇪', name: '스톡홀름', theme: 'amber', days: STOCKHOLM_DAYS },
    { tabId: 'tab-england', icon: '🇬🇧', name: '런던', theme: 'red', days: ENGLAND_DAYS },
    { tabId: 'tab-lapland', icon: '🌌', name: '북극권', dest: '로바니에미 · 트롬쇠', theme: 'emerald', days: LAPLAND_DAYS }
];
const TODAY_BUTTON = {
    blue: 'bg-blue-600 hover:bg-blue-700',
    amber: 'bg-amber-500 hover:bg-amber-600',
    red: 'bg-red-600 hover:bg-red-700',
    emerald: 'bg-emerald-600 hover:bg-emerald-700'
};
const JOURNEY_DEPART = FLIGHTS[0].legs[0];                         // 인천 출발 (12/31)
const JOURNEY_ARRIVE = FLIGHTS[0].legs[FLIGHTS[0].legs.length - 1]; // 헬싱키 도착 (1/1 = 여정 1일차)
const JOURNEY_HOME = FLIGHTS[1].legs[FLIGHTS[1].legs.length - 1];   // 인천 도착 (2/2)
const dayTitleRest = (title) => title.split(' : ').slice(1).join(' : ') || title; // '1월 16일 (토) : 런던 시내' → '런던 시내'

function getTodayPlan(dateKey = toDateKey(new Date())) {
    if (dateKey < JOURNEY_DEPART.from.date || dateKey > JOURNEY_HOME.to.date) return null;
    const entries = [];
    const flightItems = (legs) => legs.map(l => ({ time: l.from.time, title: `${l.from.city} ➔ ${l.to.city} ✈️ ${l.flightNo}` }));

    if (dateKey === JOURNEY_DEPART.from.date) {
        entries.push({ tabId: 'tab-prep', icon: '🧳', name: '출국', theme: 'blue', headline: '드디어 출국하는 날이에요! ✈️',
            label: '출국', title: '인천 ➔ 헬싱키', items: flightItems(FLIGHTS[0].legs.filter(l => l.from.date === dateKey)), button: '출발 전 탭 보기' });
    }
    TODAY_TRIPS.forEach(trip => {
        const index = trip.days.findIndex(day => dateKeyOfTitle(day.title) === dateKey);
        if (index === -1) return;
        const day = trip.days[index];
        entries.push({ ...trip, dayIndex: index, headline: `${trip.name} 여행 ${day.day}일차예요!`,
            label: `${trip.name} Day ${day.day}`, title: dayTitleRest(day.title), items: day.items });
    });
    if (dateKeyOfTitle(COPENHAGEN_DAY.title) === dateKey) {
        entries.push({ tabId: 'tab-return', icon: '🇩🇰', name: '코펜하겐', theme: 'blue', headline: '귀국길에 코펜하겐 들르는 날이에요!',
            label: '코펜하겐 경유', title: dayTitleRest(COPENHAGEN_DAY.title), items: COPENHAGEN_DAY.items });
    }
    if (dateKey === JOURNEY_HOME.to.date) {
        entries.push({ tabId: 'tab-return', icon: '🇰🇷', name: '귀국', theme: 'blue', headline: '집에 도착하는 날이에요! 🏠',
            label: '귀국', title: '코펜하겐 ➔ 인천', items: [{ time: JOURNEY_HOME.to.time, title: `${JOURNEY_HOME.to.city} 도착 🇰🇷` }] });
    }
    const finlandDay = getFinlandDay(dateKey); // 날짜를 맞바꾼 것도 반영
    const finland = finlandDay.title || (finlandDay.items && finlandDay.items.length) ? finlandDay : null;
    if (finland || !entries.length) {
        entries.push({ tabId: 'tab-finland', icon: '🌲', name: '탐페레', theme: 'blue', date: dateKey, headline: '탐페레에서 보내는 하루예요 🌲',
            label: '탐페레 일상', title: finland ? (finland.title || `일정 ${finland.items.length}개`) : '자유 일정', items: finland?.items || [], button: '일상 탭에서 보기' });
    }

    const journeyDay = Math.round((parseDate(dateKey) - parseDate(JOURNEY_ARRIVE.to.date)) / 86400000) + 1;
    return { dateKey, journeyDay, special: SPECIAL_DAYS[dateKey], entries };
}

function renderTodayPopup(plan) {
    const date = parseDate(plan.dateKey);
    const sub = [
        plan.journeyDay >= 1 ? `전체 여정 ${plan.journeyDay}일차` : '',
        plan.special ? `${plan.special.icon} ${plan.special.label}` : ''
    ].filter(Boolean).join(' · ');
    const MAX_ITEMS = 5;
    const entry = (e, i) => {
        const items = e.items.slice(0, MAX_ITEMS).map(item => `
            <li class="flex justify-center gap-2 min-w-0">
                <span class="flex-shrink-0 text-gray-400 tabular-nums">${item.time}</span>
                <span class="min-w-0 truncate text-gray-700 dark:text-gray-200">${item.added ? escapeMealText(item.title) : item.title}</span>
            </li>`).join('');
        const more = e.items.length > MAX_ITEMS ? `<li class="text-xs text-gray-400">외 ${e.items.length - MAX_ITEMS}개</li>` : '';
        return `
            <div class="text-center ${i ? 'mt-4 pt-4 border-t border-gray-100 dark:border-gray-800' : ''}">
                <p class="text-sm font-bold text-gray-800 dark:text-gray-100 mb-2">
                    <span class="${PLACE_THEMES[e.theme]} text-xs font-bold px-2 py-0.5 rounded-md mr-1 align-middle">${e.icon} ${e.label}</span>
                    ${e.title}
                </p>
                ${e.items.length ? `<ul class="space-y-1.5 text-sm mb-3">${items}${more}</ul>`
                    : `<p class="text-sm text-gray-400 mb-3">아직 등록된 일정이 없어요. 여유롭게 보내요!</p>`}
                <button type="button" data-today-go="${i}" class="w-full py-2.5 rounded-xl ${TODAY_BUTTON[e.theme]} text-white text-sm font-bold">${e.button || '오늘의 일정 보러 가기'} →</button>
            </div>`;
    };
    return `
        <div class="px-5 pt-6 pb-4 text-center bg-gradient-to-b from-blue-50 to-white dark:from-nordic-800 dark:to-nordic-900">
            <p class="text-sm font-bold text-blue-600 dark:text-blue-400">오늘은 ${date.getMonth() + 1}월 ${date.getDate()}일 (${WEEKDAYS[date.getDay()]})</p>
            <h3 id="today-title" class="mt-1 text-xl font-extrabold text-gray-900 dark:text-white break-keep">${plan.entries[0].headline}</h3>
            ${sub ? `<p class="mt-1 text-xs text-gray-500 dark:text-gray-400">${sub}</p>` : ''}
        </div>
        <div class="px-5 pb-2">
            <p class="text-xs text-gray-400 mb-3 text-center">오늘의 일정은 다음과 같아요.</p>
            ${plan.entries.map(entry).join('')}
        </div>`;
}

// 12. 실제 렌더링 실행
function renderInto(containerId, html) {
    const el = document.getElementById(containerId);
    if (el) el.innerHTML = html;
}

renderInto('helsinki-days', renderDayTabs(HELSINKI_DAYS, 'blue'));
renderInto('helsinki-week', HELSINKI_WEEK_LABEL);
renderInto('stockholm-days', renderDayTabs(STOCKHOLM_DAYS, 'amber'));
renderInto('england-days', renderDayTabs(ENGLAND_DAYS, 'red'));
renderInto('lapland-days', renderDayTabs(LAPLAND_DAYS, 'emerald'));
const stockholmWeek = findTripWeek('stockholm');
renderInto('stockholm-week', stockholmWeek ? stockholmWeek.label : '주차 미정');
renderInto('packing-list', PACKING_BAGS.map(renderPackingBag).join(''));
renderInto('budget-plan', renderBudgetPlan(BUDGET_PLAN));
renderInto('exp-currency', renderCurrencyOptions());
renderInto('edit-currency', renderCurrencyOptions());
renderInto('flight-list', FLIGHTS.map(renderFlight).join(''));
renderInto('prep-roadmap', PREP_ROADMAP.map(renderRoadmapCard).join('') + SCROLL_END_SPACER);
renderInto('airport-steps', AIRPORT_STEPS.map((step, i) => renderAirportStep(step, i === AIRPORT_STEPS.length - 1)).join('') + SCROLL_END_SPACER);
renderInto('finland-weeks', renderFinlandWeeks(FINLAND_WEEKS));
renderInto('copenhagen-day', renderLayoverDay(FLIGHTS[1], COPENHAGEN_DAY));
renderInto('cph-layover', formatLayover(FLIGHTS[1].legs[0].to.time, FLIGHTS[1].legs[1].from.time));
renderInto('route-chips', renderRouteChips());

// 본문 중간의 날짜/주차 표시 (데이터에서 가져와 채움)
const departure = parseDate(OUTBOUND_FIRST.from.date);
renderInto('departure-day', `${pad2(departure.getMonth() + 1)}.${pad2(departure.getDate())}`);
const englandWeek = findTripWeek('england');
renderInto('england-week', englandWeek ? englandWeek.label : '주차 미정');
// 탐페레 생활 진행 막대 (입주 전 D-N → 생활 중 N일째 → 끝)
const lifeStart = parseDate(FINLAND_WEEKS[0].start);
const lifeTotal = Math.round((parseDate(FINLAND_WEEKS[FINLAND_WEEKS.length - 1].end) - lifeStart) / 86400000) + 1;
function renderTampereLife() { // 날짜가 바뀌면 app.js 14-2에서 다시 부름
    const lifeDay = Math.round((parseDate(toDateKey(new Date())) - lifeStart) / 86400000) + 1;
    const lifeProgress = Math.min(Math.max(lifeDay, 0), lifeTotal);
    renderInto('tampere-life-label', lifeDay < 1 ? '입주까지' : lifeDay > lifeTotal ? '탐페레 생활 끝 👋' : `${lifeDay}일째 생활 중`);
    renderInto('tampere-life-count', lifeDay < 1 ? `D-${1 - lifeDay}` : `${lifeProgress} / ${lifeTotal}일`);
    const lifeBar = document.getElementById('tampere-life-bar');
    if (lifeBar) lifeBar.style.width = `${lifeProgress / lifeTotal * 100}%`;
}
renderTampereLife();
const laplandWeek = findTripWeek('rovaniemi');
renderInto('lapland-week', laplandWeek ? laplandWeek.label : '주차 미정');
