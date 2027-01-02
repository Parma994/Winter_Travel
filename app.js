// app.js - 대시보드 인터랙션 및 외부 API 전체 로직

// 1. 지도 변수 선언
let map;
let mapTampere;
const stayMaps = {}; // 헬싱키/스톡홀름 탭 숙소 지도 (mapId → Leaflet 지도, data/helsinki.js·stockholm.js의 stay)
const mainMapMarkers = {}; // 메인 지도 마커 (장소 키 → 마커, 경로 칩에서 이동할 때 사용)
let mainMapBounds; // 메인 지도 전체 범위

// 전역 환율 변수 (기본값: 임시 환율 1,450원)
let currentEurToKrw = 1450;
// 유로 ↔ 현지 통화 환율은 data/currency.js의 CURRENCIES[코드].rate (1유로당 금액)
const krwPerUnit = (code) => currentEurToKrw / CURRENCIES[code].rate; // 해당 통화 1단위 = 몇 원

// 실시간/저장된 환율을 CURRENCIES에 반영 (응답에 없는 통화는 임시 환율 유지)
function applyCurrencyRates(rates) {
    Object.keys(CURRENCIES).forEach(code => {
        if (code !== 'EUR' && rates[code] > 0) CURRENCIES[code].rate = rates[code];
    });
}

// 오프라인 대비: 마지막으로 성공한 API 응답을 기기에 저장해 두고, 실패하면 그 값을 시각과 함께 표시
function saveSnapshot(key, data) {
    try { localStorage.setItem(`snapshot:${key}`, JSON.stringify({ savedAt: Date.now(), data })); } catch (e) {}
}
function loadSnapshot(key) {
    try { return JSON.parse(localStorage.getItem(`snapshot:${key}`)); } catch (e) { return null; }
}
const formatSavedAt = (ms) => { const d = new Date(ms); return `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };

// 2. 탭 전환 로직 (btnElement: 하단 바 버튼, ☰ 메뉴에서 연 탭이면 null)
// btnElement: 하단 바 버튼 (여행 부채꼴에서 고른 탭이면 null → 가운데 ✈️ 여행 버튼을 파랗게)
function switchTab(tabId, btnElement) {
    if (!btnElement && TRIP_TABS.some(t => t.id === tabId)) btnElement = document.getElementById('trip-open');
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    document.body.dataset.tab = tabId; // 탭별 배경색 (index.html의 body[data-tab] 스타일)

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('text-blue-600', 'dark:text-blue-500', 'font-bold');
        btn.classList.add('text-gray-500');
    });
    if (btnElement) {
        btnElement.classList.remove('text-gray-500');
        btnElement.classList.add('text-blue-600', 'dark:text-blue-500', 'font-bold');
    }
    updateTripButton();

    window.scrollTo({ top: 0, behavior: 'smooth' });

    // 탭 복귀 시 지도 깨짐(회색 화면) 방지
    if(tabId === 'tab-main' && map) {
        setTimeout(() => map.invalidateSize(), 100);
    }
    if(tabId === 'tab-finland' && mapTampere) {
        setTimeout(() => mapTampere.invalidateSize(), 100);
    }
    if(tabId === 'tab-helsinki' || tabId === 'tab-stockholm' || tabId === 'tab-england' || tabId === 'tab-lapland') {
        Object.values(stayMaps).forEach(stayMap => setTimeout(() => stayMap.invalidateSize(), 100));
    }
    setTimeout(() => initPlaceMaps(document.getElementById(tabId)), 100);
}

// 2-1. 하단 바 가운데 ✈️ 여행 버튼 → 부채꼴로 펼쳐지는 여행 탭들 (폴더처럼)
// short: 부채꼴 버튼 아래 짧은 이름 (없으면 name)
const TRIP_TABS = [
    { id: 'tab-prep', icon: '🧳', name: '출발 전' },
    { id: 'tab-helsinki', icon: '🏙️', name: '헬싱키' },
    { id: 'tab-stockholm', icon: '🇸🇪', name: '스톡홀름' },
    { id: 'tab-england', icon: '🇬🇧', name: '런던' },
    { id: 'tab-lapland', icon: '🌌', name: '북극권' },
    { id: 'tab-return', icon: '🛬', name: '귀국 전 코펜하겐', short: '코펜하겐' }
];
const tripButton = document.getElementById('trip-open');
const tripFan = document.getElementById('trip-fan');

// 여행 버튼 아이콘: 여행 탭을 보고 있으면 그 탭 아이콘, 아니면 ✈️ (부채꼴이 열려 있으면 ✕)
function updateTripButton() {
    const current = TRIP_TABS.find(t => t.id === document.body.dataset.tab);
    tripButton.querySelector('[data-trip-icon]').textContent = tripFan.classList.contains('open') ? '✕' : current ? current.icon : '✈️';
}

// 부채꼴 버튼 위치: 여행 버튼 중심에서 위쪽 반원(165°→15°)에 고르게, 화면이 좁으면 반지름을 줄임
function openTripFan() {
    const rect = tripButton.getBoundingClientRect();
    const radius = Math.min(155, window.innerWidth / 2 - 44);
    const currentTab = document.body.dataset.tab;
    tripFan.querySelector('[data-trip-items]').style.cssText = `left: ${rect.left + rect.width / 2}px; top: ${rect.top + 18}px;`;
    tripFan.querySelector('[data-trip-items]').innerHTML = TRIP_TABS.map((t, i) => {
        const angle = (165 - (150 / (TRIP_TABS.length - 1)) * i) * Math.PI / 180;
        const x = Math.round(radius * Math.cos(angle));
        const y = Math.round(-40 - radius * Math.sin(angle));
        const active = t.id === currentTab;
        return `
            <button type="button" data-trip-tab="${t.id}" class="trip-item${active ? ' trip-active' : ''}" style="--x: ${x}px; --y: ${y}px; transition-delay: ${i * 30}ms">
                <span class="trip-bubble">${t.icon}</span>
                <span class="trip-label">${t.short || t.name}</span>
            </button>`;
    }).join('');
    tripFan.hidden = false;
    void tripFan.offsetWidth; // 숨김을 푼 상태를 먼저 그리게 해서 펼쳐지는 애니메이션이 보이게
    tripFan.classList.add('open');
    updateTripButton();
    tripButton.setAttribute('aria-expanded', 'true');
}
function closeTripFan() {
    if (tripFan.hidden) return;
    tripFan.classList.remove('open');
    tripButton.setAttribute('aria-expanded', 'false');
    updateTripButton();
    setTimeout(() => { if (!tripFan.classList.contains('open')) tripFan.hidden = true; }, 250); // 접히는 애니메이션 뒤에 숨김
}
tripButton.addEventListener('click', () => tripFan.classList.contains('open') ? closeTripFan() : openTripFan());
tripFan.addEventListener('click', (e) => {
    const item = e.target.closest('[data-trip-tab]');
    if (item) switchTab(item.dataset.tripTab, null);
    closeTripFan(); // 바깥(어두운 부분)을 눌러도 닫힘
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeTripFan(); });
// 열린 부채꼴 위에서 휠/손가락을 움직여도 뒤 화면이 스크롤되지 않게 (CSS touch-action과 같이)
tripFan.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
tripFan.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

// 여행 탭 맨 아래에 "맨 위로" 버튼
TRIP_TABS.forEach(({ id }) => {
    const section = document.getElementById(id);
    if (!section) return;
    section.insertAdjacentHTML('beforeend', `
        <div class="flex justify-center mt-4 mb-6">
            <button type="button" data-scroll-top class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold bg-white dark:bg-nordic-900 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-nordic-800 transition-colors">
                <span aria-hidden="true">↑</span> 맨 위로
            </button>
        </div>`);
});
document.addEventListener('click', (e) => {
    if (e.target.closest('[data-scroll-top]')) window.scrollTo({ top: 0, behavior: 'smooth' });
});


// 2-2. 기기 기록 동기화 (구글 시트 '기기기록' 탭, 서버 코드는 apps-script/Code.gs)
// 이 기기에만 있던 기록(먹은 기록, 냉장고, 체크리스트 등)을 시트에 올려 두고, 다른 기기/새로 깐 앱에서 받아 옴
// - 기록을 바꾸는 곳에서 localChanged(key)를 부르면 2초 뒤 시트에 올림 (오프라인이면 'sync:pending'에 모아 뒀다가 연결되면)
// - 사이트를 열 때 / 다시 볼 때 / 인터넷이 돌아올 때 시트에서 받아 옴
// - 같은 항목을 두 기기에서 고치면 나중에 고친 쪽이 이김 (항목별 updatedAt 비교)
// - 비밀번호는 가계부와 같은 'expenseKey' (없으면 동기화 안 함) / 다크 모드 등 기기별 설정과 임시 저장본은 올리지 않음
const SHEET_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbz8aKRlruKIgUlRWpEAAOzLqog6Sm3ZulxbnqNLU6byGMBd3k4ec0tz6pZqdFvldA8k/exec";
const SYNC_SKIP = (key) => ['theme', 'expenseKey', 'expenseScriptVersion', 'rateHistory', 'todayPopupSeen', 'pushDevice'].includes(key)
    || key.startsWith('snapshot:') || key.startsWith('sync:');
const SYNC_META = 'sync:meta';       // { key: 이 기기 값이 바뀐(또는 시트에서 받은) 시각 }
const SYNC_PENDING = 'sync:pending'; // 아직 시트에 못 올린 key 목록
const SYNC_LAST = 'sync:last';       // 마지막으로 시트와 맞춘 시각
const syncRead = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; } };
const syncWrite = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} };
let syncTimer = null;
let syncBusy = false;
let syncAgain = false;     // 올리는 중에 또 바뀌면 끝나고 한 번 더
let syncSupported = null;  // false = Apps Script가 아직 옛 버전 (기기기록 기능 없음)
let syncProblem = null;    // 마지막 시도가 실패한 이유: 'auth'(비밀번호 틀림) | 'network'(연결/서버 오류), 성공하면 null

// 기록을 바꾼 곳에서 호출 (값은 이미 localStorage에 써 둔 뒤)
function localChanged(key) {
    if (SYNC_SKIP(key)) return;
    const meta = syncRead(SYNC_META, {});
    meta[key] = Date.now();
    syncWrite(SYNC_META, meta);
    syncWrite(SYNC_PENDING, [...new Set([...syncRead(SYNC_PENDING, []), key])]);
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncNow, 2000);
    updateSyncStatus();
}

// 시트 쪽이 더 최근인 항목을 기기에 반영 → 바뀐 key 목록을 'syncapplied'로 알림 (화면 다시 그리기용)
function applyServerState(state) {
    const meta = syncRead(SYNC_META, {});
    let pending = syncRead(SYNC_PENDING, []);
    const changed = [];
    Object.entries(state || {}).forEach(([key, { value, updatedAt }]) => {
        if (SYNC_SKIP(key) || !(updatedAt > (meta[key] || 0))) return;
        try {
            if (value === null) localStorage.removeItem(key);
            else localStorage.setItem(key, value);
        } catch (e) { return; }
        meta[key] = updatedAt;
        pending = pending.filter(k => k !== key);
        changed.push(key);
    });
    syncWrite(SYNC_META, meta);
    syncWrite(SYNC_PENDING, pending);
    if (changed.length) document.dispatchEvent(new CustomEvent('syncapplied', { detail: changed }));
}

async function syncNow() {
    clearTimeout(syncTimer);
    let password = '';
    try { password = localStorage.getItem('expenseKey') || ''; } catch (e) {}
    if (!password || !navigator.onLine || syncSupported === false) return updateSyncStatus();
    if (syncBusy) { syncAgain = true; return; }
    syncBusy = true;
    updateSyncStatus(); // 🔄 표시
    try {
        // 1. 시트에서 받기 (옛 Apps Script는 action을 모르고 가계부 목록(배열)을 돌려줌 → 동기화 끔)
        const data = await (await fetch(`${SHEET_SCRIPT_URL}?action=state&key=${encodeURIComponent(password)}`)).json();
        if (Array.isArray(data)) { syncSupported = false; return; }
        if (!data || data.status !== 'success') { syncProblem = data && data.message === 'unauthorized' ? 'auth' : 'network'; return; }
        syncSupported = true;
        applyServerState(data.state);

        // 2. 시트보다 최근인 이 기기 항목 올리기
        //    처음 켠 기기에 이미 있던 기록(시각 모름)은 아주 옛날 것으로 쳐서, 시트에 같은 항목이 있으면 시트 쪽을 따름
        const meta = syncRead(SYNC_META, {});
        const localKeys = Object.keys(localStorage).filter(key => !SYNC_SKIP(key));
        const keys = [...new Set([...syncRead(SYNC_PENDING, []), ...localKeys])];
        const items = keys.map(key => ({ key, value: localStorage.getItem(key), updatedAt: meta[key] || 1 }))
            .filter(item => item.updatedAt > ((data.state[item.key] || {}).updatedAt || 0));
        if (items.length) {
            const response = await fetch(SHEET_SCRIPT_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // 미리 확인 요청(CORS preflight) 없이 보내기
                body: JSON.stringify({ action: 'saveState', key: password, items })
            });
            const saved = await response.json();
            if (!saved || saved.status !== 'success') { syncProblem = saved && saved.message === 'unauthorized' ? 'auth' : 'network'; return; }
            // 보내는 동안 다시 바뀐 항목은 대기 목록에 남김
            const nowMeta = syncRead(SYNC_META, {});
            syncWrite(SYNC_PENDING, syncRead(SYNC_PENDING, []).filter(key => {
                const sent = items.find(item => item.key === key);
                return !sent || (nowMeta[key] || 0) > sent.updatedAt;
            }));
            items.forEach(item => { if (!meta[item.key]) nowMeta[item.key] = item.updatedAt; });
            syncWrite(SYNC_META, nowMeta);
            applyServerState(saved.state);
        }
        syncWrite(SYNC_LAST, Date.now());
        syncProblem = null;
    } catch (error) {
        syncProblem = 'network';
        console.warn('기기 기록 동기화 실패 (다음에 다시 시도):', error);
    } finally {
        syncBusy = false;
        updateSyncStatus();
        if (syncAgain) { syncAgain = false; syncNow(); }
    }
}
window.syncNow = syncNow; // 가계부 비밀번호를 넣은 직후 바로 동기화

// 2-3. 추천 영상 (여행 탭·일상 탭 맨 아래, 화면은 render.js 11-3)
// 구글 시트 '영상' 탭에서 읽고, 붙여넣기 칸으로 추가·✕로 삭제 (아이폰 단축어는 Apps Script에 직접 보냄)
// 마지막으로 받은 목록은 기기에 저장해 두어 오프라인에서도 보임
let videos = (loadSnapshot('videos') || {}).data || [];
const videoState = { loading: false, supported: null };
let videosLoadedAt = 0;
const videoKey = () => { try { return localStorage.getItem('expenseKey') || ''; } catch (e) { return ''; } };

// 각 탭 맨 아래(맨 위로 버튼 앞)에 영상 칸 자리 만들기
VIDEO_TABS.forEach(({ id }) => {
    const section = document.getElementById(id);
    if (!section) return;
    const box = document.createElement('div');
    box.dataset.videoBox = id;
    const top = section.querySelector('[data-scroll-top]');
    if (top) section.insertBefore(box, top.parentElement);
    else section.appendChild(box);
});

function renderVideos() {
    const state = { ...videoState, hasKey: !!videoKey() };
    VIDEO_TABS.forEach(tab => {
        const box = document.querySelector(`[data-video-box="${tab.id}"]`);
        if (box) box.innerHTML = renderVideoSection(tab, videos.filter(v => videoTabOf(v.tab) === tab.id), state);
    });
}

function useVideos(list) {
    videos = list;
    saveSnapshot('videos', list);
}

async function loadVideos() {
    const key = videoKey();
    if (!key || !navigator.onLine) return renderVideos();
    videoState.loading = true;
    renderVideos();
    try {
        const data = await (await fetch(`${SHEET_SCRIPT_URL}?action=videos&key=${encodeURIComponent(key)}`)).json();
        if (Array.isArray(data)) videoState.supported = false; // 옛 Apps Script는 action을 모르고 가계부 목록을 돌려줌
        else if (data && data.status === 'success') { videoState.supported = true; useVideos(data.videos || []); }
        videosLoadedAt = Date.now();
    } catch (error) {
        console.warn('영상 목록을 불러오지 못함 (저장본 표시):', error);
    } finally {
        videoState.loading = false;
        renderVideos();
    }
}
window.loadVideos = loadVideos;

async function postVideo(body) {
    try {
        const response = await fetch(SHEET_SCRIPT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // 미리 확인 요청(CORS preflight) 없이 보내기
            body: JSON.stringify({ ...body, key: videoKey() })
        });
        const data = await response.json();
        if (!data || data.status !== 'success') throw new Error(data && data.message);
        useVideos(data.videos || []);
        renderVideos();
        return true;
    } catch (error) {
        if (error && error.message === 'memo required') alert('인스타 링크는 메모가 꼭 필요해요.');
        else alert(navigator.onLine ? '저장하지 못했어요. 잠시 후 다시 시도해 주세요.' : '오프라인이라 저장할 수 없어요.');
        return false;
    }
}

// 인스타 링크를 붙여넣으면 메모 칸을 필수로 바꿔 보여 줌
const MEMO_PLACEHOLDER = { optional: '메모 (선택, 예: 버러 마켓 맛집 3곳)', required: '메모 (인스타는 필수, 예: 세븐 다이얼스 카페)' };
document.addEventListener('input', (e) => {
    const form = e.target.closest('[data-video-add]');
    if (!form || e.target.name !== 'url') return;
    const info = parseVideoUrl(e.target.value.trim());
    const required = !!info && info.kind === 'instagram';
    form.elements.memo.required = required;
    form.elements.memo.placeholder = required ? MEMO_PLACEHOLDER.required : MEMO_PLACEHOLDER.optional;
});

document.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-video-add]');
    if (!form) return;
    e.preventDefault();
    const url = form.elements.url.value.trim();
    const info = parseVideoUrl(url);
    if (!info) return alert('링크를 확인해 주세요. (https://로 시작하는 주소)');
    if (info.kind === 'instagram' && !form.elements.memo.value.trim()) {
        form.elements.memo.focus();
        return alert('인스타 링크는 겉으로 내용이 안 보여서 메모가 꼭 필요해요.');
    }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = '…';
    await postVideo({ action: 'addVideo', tab: form.dataset.videoAdd, url, memo: form.elements.memo.value.trim() });
    renderVideos();
});

// 인스타그램 공식 퍼가기: 카드를 누르면 팝업으로 띄움 (카드 안에서 펼치면 길어져서 화면이 망가짐)
// 공개 계정 게시물만 보이고, 무거운 embed.js는 처음 열 때 한 번만 받음
const instaModal = document.getElementById('insta-modal');
const instaBody = document.getElementById('insta-body');
let instagramScript = null;
let instaFailTimer = null;

function openInstagram(permalink, title) {
    document.getElementById('insta-title').textContent = title ? `📷 ${title}` : '📷 Instagram';
    document.getElementById('insta-link').href = permalink;
    instaBody.innerHTML = `
        <blockquote class="instagram-media" data-instgrm-permalink="${permalink}?utm_source=ig_embed" data-instgrm-version="14" data-instgrm-captioned
            style="margin:0;width:100%;min-width:0;max-width:100%;border:0;border-radius:0;box-shadow:none;padding:0">
            <a href="${permalink}" target="_blank" rel="noopener" class="flex items-center justify-center h-40 text-sm text-gray-400">인스타그램 불러오는 중…</a>
        </blockquote>`;
    instaModal.hidden = false;
    document.body.style.overflow = 'hidden'; // 뒤 화면 스크롤 막기

    const process = () => window.instgrm && window.instgrm.Embeds.process();
    if (!instagramScript) {
        instagramScript = document.createElement('script');
        instagramScript.async = true;
        instagramScript.src = 'https://www.instagram.com/embed.js';
        instagramScript.onload = process;
        instagramScript.onerror = () => { instagramScript.remove(); instagramScript = null; };
        document.body.appendChild(instagramScript);
    } else {
        process();
    }
    // 비공개 계정·인터넷 끊김 등으로 못 불러오면 안내로 바꿔 둠
    clearTimeout(instaFailTimer);
    instaFailTimer = setTimeout(() => {
        if (!instaModal.hidden && !instaBody.querySelector('iframe')) {
            instaBody.innerHTML = `<a href="${permalink}" target="_blank" rel="noopener" class="flex flex-col items-center justify-center h-40 text-sm text-gray-500"><span>미리보기를 불러오지 못했어요</span><span class="text-xs text-blue-500 mt-1">인스타그램에서 열기 ↗</span></a>`;
        }
    }, 10000);
}

function closeInstagram() {
    instaModal.hidden = true;
    instaBody.innerHTML = ''; // 재생 중인 릴스 멈춤
    document.body.style.overflow = '';
    clearTimeout(instaFailTimer);
}
instaModal.addEventListener('click', (e) => { if (e.target.closest('[data-insta-close]')) closeInstagram(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !instaModal.hidden) closeInstagram(); });

document.addEventListener('click', (e) => {
    const play = e.target.closest('[data-video-play]');
    const del = e.target.closest('[data-video-delete]');
    const insta = e.target.closest('[data-insta-load]');
    const slide = e.target.closest('[data-video-scroll]');
    if (play) {
        // 썸네일을 누르면 그 자리에서 재생 (처음부터 플레이어를 여러 개 띄우면 무거워서)
        const frame = document.createElement('iframe');
        frame.src = `https://www.youtube-nocookie.com/embed/${play.dataset.videoPlay}?autoplay=1&playsinline=1`;
        frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        frame.allowFullscreen = true;
        frame.className = 'block w-full aspect-video';
        play.replaceWith(frame);
    } else if (slide) {
        const scroller = slide.closest('[data-video-box]').querySelector('[data-video-scroller]');
        const step = scroller.firstElementChild.offsetWidth + 12; // 카드 한 장 + 간격(gap-3)
        scroller.scrollBy({ left: Number(slide.dataset.videoScroll) * step, behavior: 'smooth' });
    } else if (insta) {
        openInstagram(insta.dataset.instaLoad, insta.dataset.instaTitle);
    } else if (del) {
        if (confirm('이 영상을 목록에서 지울까요?')) postVideo({ action: 'deleteVideo', id: del.dataset.videoDelete });
    }
});

// 가로로 넘길 때 "2 / 5" 표시와 양 끝 화살표 비활성화 (scroll은 위로 전달되지 않아서 capture로 받음)
document.addEventListener('scroll', (e) => {
    const scroller = e.target;
    if (!(scroller instanceof Element) || !scroller.matches('[data-video-scroller]')) return;
    const box = scroller.closest('[data-video-box]');
    const cards = scroller.children;
    const step = cards[0].offsetWidth + 12;
    const atEnd = scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 4;
    const index = atEnd ? cards.length - 1 : Math.round(scroller.scrollLeft / step);
    const pos = box.querySelector('[data-video-pos]');
    if (pos) pos.textContent = `${index + 1} / ${cards.length}`;
    box.querySelectorAll('[data-video-scroll]').forEach(button => {
        button.disabled = button.dataset.videoScroll === '-1' ? scroller.scrollLeft <= 4 : atEnd;
    });
}, { capture: true, passive: true });

renderVideos();
document.addEventListener('DOMContentLoaded', () => setTimeout(loadVideos, 1200));
window.addEventListener('online', loadVideos);
// 단축어로 보낸 뒤 앱으로 돌아오면 새로 받아 오게 (1분에 한 번까지)
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - videosLoadedAt > 60000) loadVideos();
});

// 2-4. 오늘의 일정 팝업: 여행 기간(출국일 ~ 귀국일)에 앱을 새로 열 때마다 (내용은 render.js 11-4)
// 주소 끝에 ?today=2027-01-16 을 붙이면 그날 팝업을 미리 볼 수 있음
const todayModal = document.getElementById('today-modal');
const todayParam = new URLSearchParams(location.search).get('today');
const todayPreview = /^\d{4}-\d{2}-\d{2}$/.test(todayParam || '') ? todayParam : null;
let todayPlan = null;

function openTodayPopup(dateKey) {
    todayPlan = getTodayPlan(dateKey);
    if (!todayPlan) return false;
    document.getElementById('today-body').innerHTML = renderTodayPopup(todayPlan);
    todayModal.hidden = false;
    document.body.style.overflow = 'hidden'; // 뒤 화면 스크롤 막기
    return true;
}
function closeTodayPopup() {
    if (todayModal.hidden) return;
    todayModal.hidden = true;
    document.body.style.overflow = '';
}
// 오늘의 일정 보러 가기: 그 탭으로 가서 오늘 Day 탭(또는 일상 탭의 오늘 카드)을 열고 거기로 스크롤
function goToTodayEntry(entry) {
    closeTodayPopup();
    switchTab(entry.tabId, document.querySelector(`.tab-btn[onclick*="'${entry.tabId}'"]`));
    setTimeout(() => {
        const tab = document.getElementById(entry.tabId);
        let target = null;
        if (entry.dayIndex !== undefined) {
            const dayTab = tab.querySelector(`[data-day-tab="${entry.dayIndex}"]`);
            if (dayTab) { dayTab.click(); target = dayTab.closest('[data-day-tabs]'); }
        } else if (entry.date) {
            const card = tab.querySelector(`details[data-date="${entry.date}"]`);
            if (card) {
                const panel = card.closest('.week-panel');
                if (panel && panel.hidden) tab.querySelector(`.week-tab[data-week="${panel.dataset.week}"]`)?.click();
                card.open = true;
                target = card;
            }
        } else if (entry.tabId === 'tab-return') {
            target = document.getElementById('copenhagen-day');
        }
        if (target) window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - 90, behavior: 'smooth' });
    }, 120);
}
// 일상 탭 여행 날의 '~ 여행을 떠나요 →' 줄 (render.js getFinlandTrip)
document.addEventListener('click', (e) => {
    const go = e.target.closest('[data-trip-go]');
    if (go) goToTodayEntry(getFinlandTrip(go.dataset.tripGo));
});
todayModal.addEventListener('click', (e) => {
    const go = e.target.closest('[data-today-go]');
    if (go) goToTodayEntry(todayPlan.entries[Number(go.dataset.todayGo)]);
    else if (e.target.closest('[data-today-close]')) closeTodayPopup();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeTodayPopup(); });

// 앱을 새로 열 때마다 띄움 (다른 앱에 갔다가 돌아올 때는 안 띄움)
window.addEventListener('load', () => setTimeout(() => {
    if (document.querySelector('[id$="-modal"]:not([hidden])')) return; // 그사이 다른 창을 열었으면 방해하지 않음
    openTodayPopup(todayPreview || toDateKey(new Date())); // 여행 기간이 아니면 안 띄움
}, 400));

// 오른쪽 위 백업 버튼 아이콘 + 말풍선 내용 (상태가 바뀔 때마다 호출)
const syncAgo = (ms) => {
    const min = Math.floor((Date.now() - ms) / 60000);
    const rel = min < 1 ? '방금 전' : min < 60 ? `${min}분 전` : min < 1440 ? `${Math.floor(min / 60)}시간 전` : `${Math.floor(min / 1440)}일 전`;
    return `${formatSavedAt(ms)} (${rel})`;
};
function updateSyncStatus() {
    let password = '';
    try { password = localStorage.getItem('expenseKey') || ''; } catch (e) {}
    const pending = syncRead(SYNC_PENDING, []).length;
    const last = syncRead(SYNC_LAST, 0);
    const lastLine = last ? `마지막 백업 ${syncAgo(last)}` : '아직 백업한 적 없음';
    const waiting = pending ? ` · 올릴 기록 ${pending}개` : '';
    const [icon, title, detail] =
        !password ? ['🔒', '백업 꺼짐', '가계부 탭에서 비밀번호를 넣으면 먹은 기록, 냉장고, 체크리스트가 구글 시트에 자동으로 백업돼요.']
        : syncSupported === false ? ['⚠️', 'Apps Script 업데이트 필요', 'Apps Script를 새 버전으로 배포해야 백업돼요.']
        : syncProblem === 'auth' ? ['⚠️', '비밀번호가 맞지 않아요', `가계부 탭에서 비밀번호를 다시 넣어 주세요. ${lastLine}`]
        : !navigator.onLine ? ['📴', '오프라인', `${lastLine}${waiting}. 인터넷이 연결되면 자동으로 올려요.`]
        : syncBusy ? ['🔄', '시트와 맞추는 중…', lastLine]
        : syncProblem === 'network' ? ['⚠️', '최근 백업 시도 실패', `${lastLine}${waiting}. 잠시 후 다시 시도해요.`]
        : pending ? ['⏳', `올릴 기록 ${pending}개 대기 중`, `${lastLine}. 몇 초 안에 올라가요.`]
        : last ? ['☁️', '백업 최신 상태', `${lastLine}. 기록을 바꾸면 자동으로 올라가요.`]
        : ['☁️', '곧 첫 백업을 해요', '먹은 기록, 냉장고, 체크리스트를 구글 시트에 올려요.'];
    const iconEl = document.getElementById('sync-icon');
    if (iconEl) iconEl.textContent = icon;
    const statusEl = document.getElementById('sync-status');
    if (statusEl) statusEl.textContent = `${icon} ${title}`;
    const detailEl = document.getElementById('sync-detail');
    if (detailEl) detailEl.textContent = detail;
    const nowButton = document.getElementById('sync-now');
    if (nowButton) {
        nowButton.hidden = !password || syncSupported === false;
        nowButton.disabled = syncBusy || !navigator.onLine;
    }
}

// 백업 버튼 → 말풍선 열고 닫기 (바깥을 누르거나 Esc로도 닫힘, 열려 있는 동안 1분마다 '몇 분 전' 갱신)
const syncButton = document.getElementById('sync-button');
const syncBubble = document.getElementById('sync-bubble');
let syncBubbleTimer = null;
function toggleSyncBubble(open) {
    syncBubble.hidden = !open;
    syncButton.setAttribute('aria-expanded', String(open));
    clearInterval(syncBubbleTimer);
    if (open) { updateSyncStatus(); syncBubbleTimer = setInterval(updateSyncStatus, 60000); }
}
syncButton.addEventListener('click', () => toggleSyncBubble(syncBubble.hidden));
document.getElementById('sync-now').addEventListener('click', () => syncNow());
document.addEventListener('click', (e) => {
    if (!syncBubble.hidden && !e.target.closest('#sync-bubble, #sync-button')) toggleSyncBubble(false);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !syncBubble.hidden) toggleSyncBubble(false); });

window.addEventListener('online', syncNow);
window.addEventListener('offline', updateSyncStatus);
// 다른 기기에서 바꾼 걸 받아 오게: 앱으로 다시 돌아올 때 (1분에 한 번까지)
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - syncRead(SYNC_LAST, 0) > 60000) syncNow();
});
document.addEventListener('DOMContentLoaded', () => { updateSyncStatus(); setTimeout(syncNow, 1500); });

// 3. Leaflet 지도 초기화
function initMap() {
    const mapEl = document.getElementById('map');
    if (mapEl && !map) {
        map = L.map('map', { zoomControl: false });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            crossOrigin: true, // 서비스 워커 타일 저장용
            attribution: '&copy; OpenStreetMap'
        }).addTo(map);

        const tampere = [61.4978, 23.7610];
        const helsinki = [60.1699, 24.9384];

        const createIcon = (emoji) => L.divIcon({
            html: `<div style="font-size: 22px; text-shadow: 0px 2px 4px rgba(0,0,0,0.5);">${emoji}</div>`,
            className: 'bg-transparent border-0',
            iconSize: [30, 30],
            iconAnchor: [15, 30]
        });

        mainMapMarkers.tampere = L.marker(tampere, {icon: createIcon('🇫🇮')}).bindPopup('<b>탐페레</b><br>거점').addTo(map);
        mainMapMarkers.helsinki = L.marker(helsinki, {icon: createIcon('🏙️')}).bindPopup(`<b>헬싱키</b><br>${HELSINKI_WEEK_LABEL} · 2박 3일`).addTo(map);
        L.polyline([helsinki, tampere], {color: '#3b82f6', weight: 2, dashArray: '5, 5'}).addTo(map);

        // 주말 여행지 마커 (data/finland.js의 TRIP_PLACES 중 좌표가 있는 곳, 팝업에 주차 자동 표시)
        // from이 있으면 그 여행지에서 점선을 잇고 주차도 그 여행을 따름 (예: 로바니에미 → 트롬쇠)
        const tripPlaces = Object.entries(TRIP_PLACES).filter(([, place]) => place.coords);
        tripPlaces.forEach(([key, place]) => {
            const week = findTripWeek(key) || (place.from && findTripWeek(place.from));
            const detail = [week ? week.label : '주차 미정', place.note].filter(Boolean).join(' · ');
            // 출발지: 다른 여행지 키 또는 'helsinki'/'tampere' (위에서 먼저 만든 마커 위치)
            const origin = !place.from ? tampere
                : TRIP_PLACES[place.from] ? TRIP_PLACES[place.from].coords
                : mainMapMarkers[place.from].getLatLng();
            mainMapMarkers[key] = L.marker(place.coords, {icon: createIcon(place.icon)}).bindPopup(`<b>${place.city}</b><br>${detail}`).addTo(map);
            L.polyline([origin, place.coords], {color: '#3b82f6', weight: 2, dashArray: '5, 5'}).addTo(map);
        });
        // 모든 여행지가 한 화면에 보이도록 범위 맞춤 (경로 칩의 '전체'도 이 범위로 돌아옴)
        mainMapBounds = L.latLngBounds([tampere, helsinki, ...tripPlaces.map(([, place]) => place.coords)]);
        map.fitBounds(mainMapBounds, { padding: [30, 30] });
    }

    // 핀란드 거점 숙소 지도 (TAMPERE_HOME: 12-3 일정 추가 지도에서도 씀)
    const mapTampereEl = document.getElementById('map-tampere');
    if (mapTampereEl && !mapTampere) {
        mapTampere = L.map('map-tampere', { zoomControl: false });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            crossOrigin: true, // 서비스 워커 타일 저장용
            attribution: '&copy; OpenStreetMap'
        }).addTo(mapTampere);
        
        mapTampere.setView(TAMPERE_HOME, 15);
        
        L.marker(TAMPERE_HOME, {
            icon: L.divIcon({
                html: `<div style="font-size: 26px; text-shadow: 0px 2px 4px rgba(0,0,0,0.5);">🏠</div>`,
                className: 'bg-transparent border-0',
                iconSize: [30, 30],
                iconAnchor: [15, 30]
            })
        }).bindPopup('<b>탐페레 베이스캠프</b><br>Hatanpään Valtatie 4 B').addTo(mapTampere);
    }

    // 헬싱키/스톡홀름 숙소 지도 (data/helsinki.js·stockholm.js의 stay.coords 위치에 마커)
    [...HELSINKI_DAYS, ...STOCKHOLM_DAYS, ...ENGLAND_DAYS, ...LAPLAND_DAYS].filter(day => day.stay).forEach(({ stay }) => {
        if (stayMaps[stay.mapId] || !document.getElementById(stay.mapId)) return;
        const stayMap = L.map(stay.mapId, { zoomControl: false });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            crossOrigin: true, // 서비스 워커 타일 저장용
            attribution: '&copy; OpenStreetMap'
        }).addTo(stayMap);
        stayMap.setView(stay.coords, 14);

        L.marker(stay.coords, {
            icon: L.divIcon({
                html: `<div style="font-size: 22px; text-shadow: 0px 2px 4px rgba(0,0,0,0.5);">${stay.pin || '🏨'}</div>`, // 핀 모양: stay.pin (없으면 호텔)
                className: 'bg-transparent border-0',
                iconSize: [26, 26],
                iconAnchor: [13, 26]
            })
        }).bindPopup(`<b>${stay.shortName || stay.name}</b>`).addTo(stayMap);
        stayMaps[stay.mapId] = stayMap;
    });
}
const TAMPERE_HOME = [61.4968, 23.7675]; // 탐페레 숙소 위치
setTimeout(initMap, 100);

// 일정 장소 지도 (render.js의 PLACE_MAPS, 화면에 보이는 것만 만들고 이미 있으면 크기만 새로고침)
// 휴대폰에서는 한 손가락으로 끌어도 페이지가 스크롤되도록 지도 끌기를 끄고, 두 손가락 확대/축소와 +/- 버튼만 사용
const placeMaps = {}; // 지도 상자 id → { map, markers }
function initPlaceMaps(root) {
    if (!root || typeof L === 'undefined') return;
    root.querySelectorAll('.place-map').forEach(el => {
        if (el.offsetParent === null) return; // 접힌 카드/숨은 탭 → 펼칠 때 다시 호출됨
        if (placeMaps[el.id]) { placeMaps[el.id].map.invalidateSize(); return; }

        const places = PLACE_MAPS[el.id];
        const placeMap = L.map(el.id, { dragging: !L.Browser.mobile, scrollWheelZoom: false });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            crossOrigin: true, // 서비스 워커 타일 저장용
            attribution: '&copy; OpenStreetMap'
        }).addTo(placeMap);

        const markers = places.map((place, i) => L.marker(place.coords, {
            icon: L.divIcon({
                html: `<span class="${PLACE_NUMBER_CLASS} ring-2 ring-white shadow">${i + 1}</span>`,
                className: 'bg-transparent border-0',
                iconSize: [16, 16],
                iconAnchor: [8, 8]
            })
        }).bindPopup(`<b>${place.name}</b>`).addTo(placeMap));

        if (places.length === 1) placeMap.setView(places[0].coords, 15);
        else placeMap.fitBounds(L.latLngBounds(places.map(place => place.coords)), { padding: [20, 20], maxZoom: 16 });
        placeMaps[el.id] = { map: placeMap, markers };
    });
}

// 장소 목록을 누르면 그 장소 지도의 핀으로 이동 ("지도 ↗" 링크는 그대로 Google 지도 열기)
document.addEventListener('click', (e) => {
    const item = e.target.closest('[data-place-index]');
    if (!item || e.target.closest('a')) return;
    const entry = placeMaps[item.dataset.placeMap];
    if (!entry) return;
    const marker = entry.markers[item.dataset.placeIndex];
    entry.map.closePopup();
    entry.map.flyTo(marker.getLatLng(), 16, { duration: 0.6 });
    entry.map.once('moveend', () => marker.openPopup());
});

// 경로 칩을 누르면 메인 지도가 그 여행지로 이동하고 팝업을 엶 ('전체'는 처음 범위로)
let pendingPopup = null; // 이동이 끝나면 열 팝업 (이동 중 다른 칩을 누르면 취소)
document.getElementById('route-chips').addEventListener('click', (e) => {
    const button = e.target.closest('[data-place]');
    if (!button || !map) return;
    document.querySelectorAll('#route-chips .route-place').forEach(b => b.classList.remove(...ROUTE_CHIP_ACTIVE));
    button.classList.add(...ROUTE_CHIP_ACTIVE);

    if (pendingPopup) map.off('moveend', pendingPopup);
    pendingPopup = null;
    map.closePopup();

    if (button.dataset.place === 'all') {
        map.flyToBounds(mainMapBounds, { padding: [30, 30], duration: 0.8 });
        return;
    }
    const marker = mainMapMarkers[button.dataset.place];
    if (!marker) return;
    // flyTo가 진행 중이던 이전 이동을 멈추면서 moveend를 보내므로, 예약은 flyTo 다음에 걸어야 이번 이동이 끝날 때 열림
    map.flyTo(marker.getLatLng(), 7, { duration: 0.8 });
    pendingPopup = () => { pendingPopup = null; marker.openPopup(); };
    map.once('moveend', pendingPopup);
});

// 4. 다크모드 On/Off 토글
const themeButton = document.getElementById('theme-toggle'); // 오른쪽 위 ☀️/🌙 버튼
const themeLabel = document.getElementById('theme-label');
const htmlElement = document.documentElement;

function updateThemeUI(isDark) {
    if (isDark) {
        htmlElement.classList.add('dark');
        if (themeButton) themeButton.setAttribute('aria-pressed', 'true');
        if (themeLabel) themeLabel.textContent = '🌙';
        localStorage.setItem('theme', 'dark');
    } else {
        htmlElement.classList.remove('dark');
        if (themeButton) themeButton.setAttribute('aria-pressed', 'false');
        if (themeLabel) themeLabel.textContent = '☀️';
        localStorage.setItem('theme', 'light');
    }
}

if (localStorage.getItem('theme') === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    updateThemeUI(true);
} else {
    updateThemeUI(false);
}

if (themeButton) {
    themeButton.addEventListener('click', () => updateThemeUI(!htmlElement.classList.contains('dark')));
}

// 5. D-Day 실시간 슬라이드 애니메이션 타이머
const departureDate = new Date(`${OUTBOUND_FIRST.from.date}T${OUTBOUND_FIRST.from.time}:00`).getTime(); // data/flights.js 출국 첫 비행기

function animateValue(id, newValue) {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.getAttribute('data-value') !== newValue) {
        el.setAttribute('data-value', newValue);
        el.innerHTML = `<span class="inline-block animate-slide-up">${newValue}</span>`;
    }
}

function updateDday() {
    const now = new Date().getTime();
    const distance = departureDate - now;
    const dValEl = document.getElementById('d-val');
    
    if (distance > 0) {
        const days = Math.floor(distance / (1000 * 60 * 60 * 24));
        const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((distance % (1000 * 60)) / 1000);
        
        const h = String(hours).padStart(2, '0');
        const m = String(minutes).padStart(2, '0');
        const s = String(seconds).padStart(2, '0');
        
        if (dValEl) {
            dValEl.innerHTML = `<span class="text-white mr-1 drop-shadow-md">D-</span><span class="inline-block bg-white text-[#003580] px-2.5 py-0.5 rounded-lg shadow-[0_4px_10px_rgba(0,0,0,0.5)] transform -translate-y-0.5">${days}</span><span class="text-white ml-2 mr-3 opacity-50">|</span>`;
        }
        animateValue('h-val', h);
        animateValue('m-val', m);
        animateValue('s-val', s);
        
    } else if (distance > -86400000) {
        if (dValEl) dValEl.innerHTML = `<span class="inline-block bg-white text-[#003580] px-3 py-1 rounded-lg shadow-lg">D-Day!</span>`;
    } else {
        const pastDays = Math.floor(Math.abs(distance) / (1000 * 60 * 60 * 24));
        if (dValEl) {
            dValEl.innerHTML = `<span class="text-white mr-1 drop-shadow-md">D+</span><span class="inline-block bg-white text-[#003580] px-2.5 py-0.5 rounded-lg shadow-[0_4px_10px_rgba(0,0,0,0.5)] transform -translate-y-0.5">${pastDays}</span><span class="text-white ml-2 mr-3 opacity-50">|</span>`;
        }
    }
}
updateDday();
setInterval(updateDday, 1000);

// 6. 지금 있는 도시의 실시간 시각 & 날씨 API (Open-Meteo), 날짜별 도시는 data/weather.js
function updateLocalTime() {
    const city = WEATHER_CITIES[cityAt(Date.now())];
    document.getElementById('local-city').textContent = city.name;
    document.getElementById('local-time').textContent = new Date().toLocaleTimeString('ko-KR', { timeZone: city.timeZone, hour: '2-digit', minute: '2-digit', hour12: false });
}

const FORECAST_HOURS = 12; // 펼치면 보여 줄 시간별 예보 개수
const FORECAST_DAYS = 3;   // 내일부터 며칠
const HOUR_MS = 3600000;
// 지금 있는 도시의 오늘 날짜 + days일 → 'YYYY-MM-DD'
function forecastDate(days) {
    const date = parseDate(new Date().toLocaleDateString('sv-SE', { timeZone: WEATHER_CITIES[cityAt(Date.now())].timeZone }));
    date.setDate(date.getDate() + days);
    return toDateKey(date);
}

// 지금 있는 도시와 앞으로 며칠 안에 갈 도시의 날씨를 한 번에 받아 옴
async function fetchWeather() {
    try {
        const now = Date.now();
        const keys = [...new Set([
            ...Array.from({ length: (FORECAST_DAYS + 1) * 24 }, (_, i) => cityAt(now + i * HOUR_MS)), // 밤에만 머무는 도시도 포함 (오로라)
            ...Array.from({ length: FORECAST_DAYS }, (_, i) => citiesOn(forecastDate(i + 1))).flat()
        ])];
        const list = (field) => keys.map(key => WEATHER_CITIES[key][field]).join(',');
        const response = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${list('lat')}&longitude=${list('lon')}&timezone=${encodeURIComponent(list('timeZone'))}`
            + '&current=temperature_2m,apparent_temperature,weather_code,is_day'
            + '&hourly=temperature_2m,weather_code,precipitation_probability,is_day,cloud_cover'
            + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset'
            + `&forecast_days=${FORECAST_DAYS + 2}`)).json();
        const clock = (time) => time.split('T')[1];
        const cities = {};
        [response].flat().forEach(({ current, hourly, daily }, c) => { // 한 도시면 배열이 아님
            cities[keys[c]] = {
                now: { temp: Math.round(current.temperature_2m), feels: Math.round(current.apparent_temperature), code: current.weather_code, night: !current.is_day },
                hourly: hourly.time.map((time, i) => ({ start: Date.parse(time + WEATHER_CITIES[keys[c]].offset), hour: Number(time.slice(11, 13)), temp: Math.round(hourly.temperature_2m[i]),
                    code: hourly.weather_code[i], rain: hourly.precipitation_probability[i], night: !hourly.is_day[i], cloud: hourly.cloud_cover[i] })),
                daily: Object.fromEntries(daily.time.map((date, i) => [date, { code: daily.weather_code[i], max: Math.round(daily.temperature_2m_max[i]), min: Math.round(daily.temperature_2m_min[i]),
                    rain: daily.precipitation_probability_max[i], sunrise: clock(daily.sunrise[i]), sunset: clock(daily.sunset[i]) }]))
            };
        });
        saveSnapshot('weather', { cities });
        renderWeather({ cities });
        renderAurora();
    } catch (error) {
        console.error("날씨 정보 조회 실패:", error);
        const snapshot = loadSnapshot('weather');
        if (snapshot && snapshot.data.cities) renderWeather(snapshot.data, snapshot.savedAt);
        renderAurora();
    }
}

// 날씨 코드(WMO) → [아이콘, 이름]
function describeWeather(code, night) {
    if (code === 0) return [night ? '🌙' : '☀️', '맑음'];
    if (code <= 2) return [night ? '☁️' : '⛅', '구름 조금'];
    if (code === 45 || code === 48) return ['🌫️', '안개'];
    if ([56, 57, 66, 67].includes(code)) return ['🧊', '어는 비']; // 길이 얼어붙는 비
    if (code >= 51 && code <= 65) return ['🌧️', '비'];
    if (code >= 71 && code <= 77) return ['❄️', '눈'];
    if (code >= 80 && code <= 82) return ['🌦️', '소나기'];
    if (code >= 85 && code <= 86) return ['🌨️', '소낙눈'];
    if (code >= 95) return ['⛈️', '뇌우'];
    return ['☁️', '흐림'];
}

// savedAt이 있으면 오프라인 저장본이라는 표시를 함께 보여줌
function renderWeather({ cities }, savedAt) {
    const now = Date.now();
    const here = cityAt(now);
    const rainText = (rain) => rain ? `💧${rain}%` : '';

    // 펼치면 보이는 예보: 다음 정시부터 시간별 (그 시각에 있을 도시) + 내일부터 날짜별 (그날 있을 도시, 이동하는 날은 두 곳)
    const hours = [];
    for (let time = Math.floor(now / HOUR_MS + 1) * HOUR_MS; hours.length < FORECAST_HOURS; time += HOUR_MS) {
        const city = cityAt(time);
        const hour = cities[city] && cities[city].hourly.find(h => h.start === time);
        if (!hour) break;
        hours.push({ ...hour, city });
    }
    const days = Array.from({ length: FORECAST_DAYS }, (_, i) => {
        const date = forecastDate(i + 1);
        return citiesOn(date).filter(city => cities[city] && cities[city].daily[date])
            .map((city, n) => ({ ...cities[city].daily[date], name: WEATHER_CITIES[city].name, date: n ? '' : date, label: n ? '' : ['내일', '모레'][i] || '' }));
    }).flat();
    const moving = hours.some(h => h.city !== here); // 12시간 안에 도시가 바뀌면 바뀌는 시각 위에 도시 이름을 적음

    // 카드에 늘 보이는 지금 날씨 (저장본에 지금 도시가 없으면 그대로 둠)
    const current = cities[here];
    const today = current && current.daily[forecastDate(0)];
    if (current) {
        const [icon, desc] = describeWeather(current.now.code, current.now.night);
        document.getElementById('weather-temp').textContent = `${current.now.temp}°C`;
        document.getElementById('weather-icon').textContent = icon;
        document.getElementById('weather-desc').textContent = desc;
        document.getElementById('weather-sun').textContent = [WEATHER_CITIES[here].name, today && `일출 ${today.sunrise} · 일몰 ${today.sunset}`, savedAt && `${formatSavedAt(savedAt)} 기준`].filter(Boolean).join(' · ');
    }

    document.getElementById('weather-more').innerHTML = !hours.length && !days.length
        ? '<p class="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 text-xs text-gray-400 text-center">인터넷이 연결되면 예보를 보여드려요.</p>'
        : `
        <div class="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <p class="flex justify-between text-xs font-bold text-gray-500 dark:text-gray-400 mb-2"><span>${WEATHER_CITIES[here].name} 시간별 예보</span>${current ? `<span class="font-medium">지금 체감 ${current.now.feels}°</span>` : ''}</p>
            <div class="flex gap-1 overflow-x-auto hide-scrollbar">
                ${hours.map((h, i) => `
                <div class="flex-shrink-0 w-12 text-center">
                    ${moving ? `<p class="h-4 text-[10px] font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">${h.city !== (i ? hours[i - 1].city : here) ? WEATHER_CITIES[h.city].name : ''}</p>` : ''}
                    <p class="text-[11px] text-gray-500 dark:text-gray-400">${h.hour === 0 ? '내일 0시' : `${h.hour}시`}</p>
                    <p class="text-xl my-0.5" title="${describeWeather(h.code, h.night)[1]}">${describeWeather(h.code, h.night)[0]}</p>
                    <p class="text-sm font-bold text-gray-800 dark:text-gray-100 tabular-nums">${h.temp}°</p>
                    <p class="text-[10px] text-blue-500 dark:text-blue-400 tabular-nums h-4">${rainText(h.rain)}</p>
                </div>`).join('')}
            </div>
            <ul class="mt-2 pt-2 border-t border-gray-100 dark:border-gray-800 space-y-2">
                ${days.map(d => `
                <li class="flex items-center gap-2 text-sm">
                    <span class="w-16 flex-shrink-0 font-bold text-gray-700 dark:text-gray-200">${d.date && (d.label ? `${d.label} <span class="text-[11px] font-medium text-gray-400">${formatMonthDay(parseDate(d.date))}</span>` : formatShortDate(parseDate(d.date)))}</span>
                    <span class="text-xl flex-shrink-0">${describeWeather(d.code)[0]}</span>
                    <span class="flex-1 min-w-0 text-gray-600 dark:text-gray-300"><b class="text-gray-800 dark:text-gray-100">${d.name}</b> ${describeWeather(d.code)[1]} <span class="text-[11px] text-blue-500 dark:text-blue-400">${rainText(d.rain)}</span><span class="block text-[10px] text-gray-400">일출 ${d.sunrise} · 일몰 ${d.sunset}</span></span>
                    <span class="flex-shrink-0 font-bold tabular-nums"><span class="text-blue-500 dark:text-blue-400">${d.min}°</span> <span class="text-gray-300 dark:text-gray-600">/</span> <span class="text-red-500 dark:text-red-400">${d.max}°</span></span>
                </li>`).join('')}
            </ul>
        </div>`;
}

// 날씨 카드 펼치기/접기
function toggleWeather() {
    const more = document.getElementById('weather-more');
    more.hidden = !more.hidden;
    document.getElementById('weather-toggle-icon').classList.toggle('rotate-180', !more.hidden);
}

updateLocalTime();
setInterval(updateLocalTime, 60000);
fetchWeather();

// 6-1. 오늘 밤 오로라: NOAA의 KP 예보(3시간 단위, 약 3일치) + 6번에서 받은 구름 예보
const AURORA_NIGHTS = 3;
const KP_BLOCK_MS = 3 * HOUR_MS;
const AURORA_LEVELS = [
    { name: '낮음', badge: 'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300' },
    { name: '보통', badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
    { name: '높음', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' }
];
let kpFailed = false;    // 방금 받기에 실패해서 저장본을 쓰는 중인지
let auroraOpen = false;  // 펼침 여부 (다시 그려도 유지)

async function fetchKp() {
    try {
        const rows = await (await fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json')).json();
        const blocks = rows.map(row => ({ start: Date.parse(`${row.time_tag}Z`), kp: Number(row.kp) })) // 시각은 UTC
            .filter(b => b.kp >= 0 && b.start > Date.now() - 24 * HOUR_MS);
        if (!blocks.length) throw new Error('KP 예보 형식이 다름');
        kpFailed = false;
        saveSnapshot('kp', blocks);
    } catch (error) {
        console.error("KP 예보 조회 실패:", error);
        kpFailed = true;
    }
    renderAurora();
}

// 앞으로의 밤(현지 18시~다음 날 5시)을 시간별로 모음 → [{ date, hours: [{ hour, city, kp, cloud, level }] }]
// 시각마다 그때 있을 도시의 구름과 KP 기준을 씀. 예보가 없는 시각은 뺌
function auroraNights(blocks, cities) {
    const nights = new Map();
    const from = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;
    for (let time = from; time < from + (AURORA_NIGHTS + 1) * 24 * HOUR_MS; time += HOUR_MS) {
        const city = cityAt(time);
        const { offset, auroraKp } = WEATHER_CITIES[city];
        const localTime = (ms) => new Date(ms + Number(offset.slice(0, 3)) * HOUR_MS).toISOString();
        const hour = Number(localTime(time).slice(11, 13));
        if (hour >= 5 && hour < 18) continue;
        const date = localTime(hour < 5 ? time - 12 * HOUR_MS : time).slice(0, 10); // 새벽은 전날 밤에 포함
        if (!nights.has(date)) nights.set(date, []);

        const block = blocks.find(b => b.start <= time && time < b.start + KP_BLOCK_MS);
        const weather = cities[city] && cities[city].hourly.find(h => h.start === time);
        if (!block || !weather || weather.cloud === undefined) continue;
        const kp = Math.round(block.kp); // 3.67(=4-)은 4로 봄
        const cloud = weather.cloud;
        const level = auroraKp === undefined || kp < auroraKp || cloud >= 80 ? 0 : kp > auroraKp && cloud < 40 ? 2 : 1;
        nights.get(date).push({ hour, city, kp, cloud, level });
    }
    return [...nights].slice(0, AURORA_NIGHTS).map(([date, hours]) => ({ date, hours }));
}

// 그 밤에서 가장 좋은 때: 가능성 → KP → 구름 적은 순 (같은 도시, KP, 가능성이 이어지는 시간을 한 덩어리로)
function bestAuroraTime(hours) {
    const spans = [];
    hours.forEach(h => {
        const last = spans[spans.length - 1];
        if (last && last.city === h.city && last.kp === h.kp && last.level === h.level && (last.end % 24) === h.hour) {
            last.end++;
            last.clouds.push(h.cloud);
        } else spans.push({ ...h, start: h.hour, end: h.hour + 1, clouds: [h.cloud] });
    });
    return spans.map(s => ({ ...s, end: s.end % 24, cloud: Math.round(s.clouds.reduce((a, b) => a + b) / s.clouds.length) }))
        .sort((a, b) => b.level - a.level || b.kp - a.kp || a.cloud - b.cloud)[0];
}

function renderAurora() {
    const card = document.getElementById('aurora-card');
    const kpSaved = loadSnapshot('kp');
    const weatherSaved = loadSnapshot('weather');
    const hasCities = weatherSaved && weatherSaved.data.cities;
    if (!kpFailed && !(kpSaved && hasCities)) return; // 아직 받는 중

    const nights = kpSaved && hasCities ? auroraNights(kpSaved.data, weatherSaved.data.cities) : [];
    const tonight = nights[0] && bestAuroraTime(nights[0].hours);
    // 런던, 코펜하겐처럼 남쪽 도시는 KP가 아주 높은 날만 보여 줌
    const isFarSouth = (city) => !(WEATHER_CITIES[city].auroraKp < 6);
    const tooFar = (best) => isFarSouth(best.city) && !(best.kp >= WEATHER_CITIES[best.city].auroraKp);
    card.hidden = tonight ? tooFar(tonight) : isFarSouth(cityAt(Date.now()));
    if (card.hidden) return;

    const box = 'bg-white/95 dark:bg-nordic-900/95 backdrop-blur-md p-4 rounded-xl shadow-lg border border-gray-200 dark:border-gray-800';
    if (!tonight) {
        card.innerHTML = `<div class="${box} flex items-center gap-3"><span class="text-3xl">🌌</span><p class="text-xs text-gray-500 dark:text-gray-400">오늘 밤 오로라 예보를 불러오지 못했어요. 인터넷이 연결되면 다시 받아 올게요.</p></div>`;
        return;
    }

    const need = WEATHER_CITIES[tonight.city].auroraKp;
    const name = WEATHER_CITIES[tonight.city].name;
    const overhead = need <= 1; // 라플란드에서는 북쪽뿐 아니라 머리 위에도 뜸
    const advice = tonight.kp < need ? `${name}에서는 KP ${need}부터 볼 만해요`
        : tonight.level === 0 ? '구름이 많아서 보기 어려워요'
        : tonight.level === 1 ? (tonight.cloud >= 40 ? '구름 사이로 보일 수 있어요' : overhead ? '약하게 보일 수 있어요' : '북쪽 하늘 낮게 보일 수 있어요')
        : `불빛 없는 곳에서 ${overhead ? '하늘을 올려다보세요' : '북쪽 하늘을 보세요'}`;
    const badge = (level) => `<span class="${AURORA_LEVELS[level].badge} text-[11px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap">${AURORA_LEVELS[level].name}</span>`;
    const range = (best) => `${best.start}~${best.end}시`;
    const moving = nights[0].hours.some(h => h.city !== nights[0].hours[0].city);
    const oldest = Math.min(kpSaved.savedAt, weatherSaved.savedAt);

    card.innerHTML = `
        <div class="${box}">
            <div onclick="toggleAurora()" class="flex justify-between items-center gap-3 cursor-pointer">
                <div class="flex items-center gap-3 min-w-0">
                    <span class="text-3xl">🌌</span>
                    <div class="min-w-0">
                        <p class="flex items-center gap-1.5 text-sm font-bold text-gray-800 dark:text-gray-100">오늘 밤 오로라 ${badge(tonight.level)}<span id="aurora-toggle-icon" class="inline-block text-[10px] font-normal text-gray-400 transition-transform duration-300 ${auroraOpen ? 'rotate-180' : ''}">▼</span></p>
                        <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">${advice}</p>
                        <p class="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">${name} · ${range(tonight)} · 구름 ${tonight.cloud}%${kpFailed || !navigator.onLine ? ` · ${formatSavedAt(oldest)} 기준` : ''}</p>
                    </div>
                </div>
                <div class="text-right shrink-0">
                    <p class="text-xs text-gray-500 dark:text-gray-400 mb-0.5">KP</p>
                    <span class="text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">${tonight.kp}</span>
                </div>
            </div>
            <!-- 펼치면 보이는 예보 -->
            <div id="aurora-more" ${auroraOpen ? '' : 'hidden'}>
                <div class="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                    <p class="text-xs font-bold text-gray-500 dark:text-gray-400 mb-2">오늘 밤 시간별</p>
                    <div class="flex gap-1 overflow-x-auto hide-scrollbar">
                        ${nights[0].hours.map((h, i, all) => `
                        <div class="flex-shrink-0 w-12 text-center">
                            ${moving ? `<p class="h-4 text-[10px] font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">${!i || h.city !== all[i - 1].city ? WEATHER_CITIES[h.city].name : ''}</p>` : ''}
                            <p class="text-[11px] text-gray-500 dark:text-gray-400">${h.hour}시</p>
                            <p class="my-1 text-sm font-bold text-gray-800 dark:text-gray-100 tabular-nums">KP ${h.kp}</p>
                            ${badge(h.level)}
                            <p class="mt-1 text-[10px] text-gray-500 dark:text-gray-400 tabular-nums">☁️${h.cloud}%</p>
                        </div>`).join('')}
                    </div>
                    <ul class="mt-3 pt-2 border-t border-gray-100 dark:border-gray-800 space-y-2">
                        ${nights.map(({ date, hours }, i) => ({ date, i, best: bestAuroraTime(hours) })).filter(({ best }) => best && !tooFar(best)).map(({ date, i, best }) => `
                        <li class="flex items-center gap-2 text-sm">
                            <span class="w-16 flex-shrink-0 font-bold text-gray-700 dark:text-gray-200">${i ? formatShortDate(parseDate(date)) : '오늘 밤'}</span>
                            <span class="flex-1 min-w-0 text-gray-600 dark:text-gray-300"><b class="text-gray-800 dark:text-gray-100">${WEATHER_CITIES[best.city].name}</b> KP ${best.kp}<span class="block text-[10px] text-gray-400">${range(best)} · 구름 ${best.cloud}%</span></span>
                            ${badge(best.level)}
                        </li>`).join('')}
                    </ul>
                    <p class="mt-3 text-[10px] text-gray-400 dark:text-gray-500">밤마다 가장 좋은 시간대예요. 예보는 자주 바뀌니 나가기 직전에 다시 확인하세요. (NOAA · Open-Meteo)</p>
                </div>
            </div>
        </div>`;
}

// 오로라 카드 펼치기/접기
function toggleAurora() {
    auroraOpen = !auroraOpen;
    document.getElementById('aurora-more').hidden = !auroraOpen;
    document.getElementById('aurora-toggle-icon').classList.toggle('rotate-180', auroraOpen);
}

fetchKp();

// 7. 상세 예산표 토글
function toggleBudgetTable() {
    const content = document.getElementById('budget-table-content');
    const icon = document.getElementById('budget-toggle-icon');
    if (!content || !icon) return;
    
    if (content.classList.contains('hidden')) {
        content.classList.remove('hidden');
        icon.classList.add('rotate-180');
    } else {
        content.classList.add('hidden');
        icon.classList.remove('rotate-180');
    }
}

// 8. 실시간 환율 API 연동 (실시간 최신 환율 + 로컬스토리지/CDN 하이브리드 변동폭 계산)
async function fetchExchangeRateAndCalculate() {
    const rateValEl = document.getElementById('exchange-rate-val');
    const dateEl = document.getElementById('exchange-date');
    const krwElements = document.querySelectorAll('.krw-calc');
    
    const budgetRateEl = document.getElementById('budget-exchange-rate');

    try {
        // 1. 실시간 최신 환율 호출 (open.er-api.com)
        const liveRes = await fetch('https://open.er-api.com/v6/latest/EUR');
        const liveData = await liveRes.json();

        if (!liveData || !liveData.rates) {
            throw new Error("실시간 환율 데이터를 불러올 수 없습니다.");
        }

        currentEurToKrw = liveData.rates.KRW;
        applyCurrencyRates(liveData.rates);

        const updateDateObj = new Date(liveData.time_last_update_utc);
        const updateDate = updateDateObj.toLocaleDateString('ko-KR');
        const todayKey = updateDateObj.toISOString().split('T')[0];

        // 2. 통화별 변동폭 계산 (원화 기준, 로컬 스토리지 우선 확인 -> 없으면 CDN 과거 데이터 호출)
        const codes = Object.keys(CURRENCIES);
        const todayKrw = Object.fromEntries(codes.map(code => [code, krwPerUnit(code)]));
        const diffFrom = (pastKrw) => Object.fromEntries(codes.map(code =>
            [code, pastKrw[code] > 0 ? todayKrw[code] - pastKrw[code] : 0]));
        let diffs = {};

        // 기기에 저장된 이전 환율 기록 { prevDate, prev, todayDate, today, diffs } (통화별 1단위 원화)
        // 유로/파운드만 저장하던 예전 형식이면 버리고 새로 시작
        const rawHistory = JSON.parse(localStorage.getItem('rateHistory') || '{}');
        const savedHistory = rawHistory.today ? rawHistory : {};

        // 만약 기기에 '오늘 이전 날짜'에 저장된 환율이 있다면 그 값과 비교
        if (savedHistory.prevDate && savedHistory.prevDate !== todayKey) {
            diffs = diffFrom(savedHistory.prev);
        } else if (savedHistory.todayDate === todayKey && savedHistory.diffs) {
            // 오늘 이미 계산해 둔 변동폭이 있다면 그대로 재사용
            diffs = savedHistory.diffs;
        } else {
            // 기기에 기록이 없는 첫 접속일 경우: 3일 전 데이터를 CDN에서 가져와 비교 (시차/주말 중복 완벽 회피)
            try {
                const compareDate = new Date(updateDateObj);
                compareDate.setDate(compareDate.getDate() - 3);
                const compareDateStr = compareDate.toISOString().split('T')[0];

                const histRes = await fetch(`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${compareDateStr}/v1/currencies/eur.json`);
                if (histRes.ok) {
                    const past = (await histRes.json()).eur; // { krw, gbp, sek, ... } 1유로당 금액
                    diffs = diffFrom(Object.fromEntries(codes.map(code =>
                        [code, code === 'EUR' ? past.krw : past.krw / past[code.toLowerCase()]])));
                }
            } catch (e) {
                console.warn("과거 환율 CDN 조회 생략:", e);
            }
        }

        // 오늘 환율과 계산된 변동폭을 로컬 스토리지에 백업 (내일 접속 시 비교 기준점이 됨)
        if (savedHistory.todayDate !== todayKey) {
            localStorage.setItem('rateHistory', JSON.stringify({
                prevDate: savedHistory.todayDate || todayKey,
                prev: savedHistory.today || todayKrw,
                todayDate: todayKey,
                today: todayKrw,
                diffs
            }));
        }

        const rates = Object.fromEntries(codes.map(code => [code, CURRENCIES[code].rate]));
        saveSnapshot('exchange', { eurKrw: currentEurToKrw, rates, updateDate, diffs });
        renderExchangeRates(diffs, `기준일: ${updateDate}`, `환율 기준: ${updateDate}`);

    } catch (error) {
        console.error("환율 API 호출 실패:", error);
        const snapshot = loadSnapshot('exchange');
        if (snapshot) {
            // 마지막으로 받아 둔 실제 환율로 계산 (임시 환율보다 정확)
            // eurGbp/eurDiff/gbpDiff: 통화를 늘리기 전에 저장된 저장본
            const { eurKrw, rates, eurGbp, updateDate, diffs, eurDiff, gbpDiff } = snapshot.data;
            currentEurToKrw = eurKrw;
            applyCurrencyRates(rates || { GBP: eurGbp });
            const savedLabel = `오프라인 · ${updateDate} 환율 (${formatSavedAt(snapshot.savedAt)} 저장)`;
            renderExchangeRates(diffs || { EUR: eurDiff, GBP: gbpDiff }, savedLabel, savedLabel);
            return;
        }
        if (rateValEl) rateValEl.innerHTML = "불러오기 실패";
        if (dateEl) dateEl.textContent = "오프라인 상태입니다";
        if (budgetRateEl) budgetRateEl.innerHTML = "€1 = 임시 1,450원<br>£1 = 임시 1,705원";
        updateBudgetAmounts();

        krwElements.forEach(el => {
            const eurAmount = parseFloat(el.getAttribute('data-eur'));
            if (!isNaN(eurAmount)) {
                const rawKrw = eurAmount * currentEurToKrw;
                const roundedKrw = Math.round(rawKrw / 100) * 100;
                el.textContent = `(약 ${roundedKrw.toLocaleString('ko-KR')}원 *임시환율)`;
            }
        });
    }
}

// 메인 환율 배너 펼치기/접기 (유로 + 이번 주차 통화 아래에 나머지 통화 목록)
function toggleExchangeRates() {
    const more = document.getElementById('exchange-rate-more');
    const icon = document.getElementById('exchange-toggle-icon');
    if (!more || !icon) return;
    more.hidden = !more.hidden;
    icon.classList.toggle('rotate-180', !more.hidden);
}

// 현재 환율 전역 변수로 메인 배너/가계부 배너/예산표 원화 금액을 그림
// diffs: 통화별 전날(또는 3일 전) 대비 1단위 원화 변동폭 { EUR: 3.2, GBP: -1.1, ... }
function renderExchangeRates(diffs, dateLabel, budgetDateLabel) {
        const rateValEl = document.getElementById('exchange-rate-val');
        const rateListEl = document.getElementById('exchange-rate-list');
        const dateEl = document.getElementById('exchange-date');
        const krwElements = document.querySelectorAll('.krw-calc');
        const budgetRateEl = document.getElementById('budget-exchange-rate');
        const budgetDateEl = document.getElementById('budget-exchange-date');

        const formatKrw = (krw) => krw.toLocaleString('ko-KR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
        const rateText = (code) => `${formatMoney(1, code)} = ${formatKrw(krwPerUnit(code))}원`;

        // 변동폭 UI 생성 함수 (상승=빨간색▲, 하락=파란색▼)
        const getDiffHtml = (diff = 0) => {
            if (Math.abs(diff) < 0.01) return `<span class="text-[11px] ml-1.5 text-gray-400 font-bold">- 0.00원</span>`;
            const isUp = diff > 0;
            const color = isUp ? 'text-red-500 dark:text-red-400' : 'text-blue-500 dark:text-blue-400';
            const sign = isUp ? '▲' : '▼';
            return `<span class="text-[11px] ml-1.5 font-bold ${color}">${sign} ${formatKrw(Math.abs(diff))}원</span>`;
        };

        // 유로 + 이번 주차 여행지 통화(여행 전에는 파운드)는 크게, 나머지는 펼치면 보이는 목록으로
        const featured = ['EUR', ...getFeaturedCurrencies()];
        const others = Object.keys(CURRENCIES).filter(code => !featured.includes(code) && !CURRENCIES[code].home);

        // 1. 메인 환율 배너 업데이트
        if (rateValEl) {
            rateValEl.innerHTML = featured.map((code, i) => `
                <div class="flex items-center justify-end${i ? ' mt-0.5' : ''}">
                    <div class="text-lg font-black ${i ? 'text-[#f87171] tracking-tight' : 'text-blue-600 dark:text-blue-400'}">${rateText(code)}</div>
                    ${getDiffHtml(diffs[code])}
                </div>`).join('');
        }
        if (rateListEl) {
            rateListEl.innerHTML = others.map(code => `
                <div class="flex justify-between items-center gap-2">
                    <span class="text-sm font-bold text-emerald-800 dark:text-emerald-300">${CURRENCIES[code].flag ? `${CURRENCIES[code].flag} ` : ''}${CURRENCIES[code].name} <span class="font-normal text-emerald-600 dark:text-emerald-400">${code}</span></span>
                    <div class="text-right leading-tight">
                        <div class="flex items-center justify-end">
                            <span class="text-base font-black text-gray-700 dark:text-gray-200">${rateText(code)}</span>
                            ${getDiffHtml(diffs[code])}
                        </div>
                        <span class="text-xs text-gray-400">€1 = ${CURRENCIES[code].rate.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} ${code}</span>
                    </div>
                </div>`).join('');
        }
        if (dateEl) dateEl.textContent = dateLabel;

        // 2. 가계부 탭 미니 배너 업데이트
        if (budgetRateEl) {
            budgetRateEl.innerHTML = featured.map(rateText).join('<br>');
            budgetRateEl.classList.add('leading-tight', 'text-right');
        }
        if (budgetDateEl) budgetDateEl.textContent = budgetDateLabel;

        // 3. 메인 탭 예산표 유로 환산(현지 통화 항목/합계) 및 원화 계산 (100원 단위 반올림)
        updateBudgetAmounts();
        krwElements.forEach(el => {
            const eurAmount = parseFloat(el.getAttribute('data-eur'));
            if (!isNaN(eurAmount)) {
                const rawKrw = eurAmount * currentEurToKrw;
                const roundedKrw = Math.round(rawKrw / 100) * 100;
                el.textContent = `(약 ${roundedKrw.toLocaleString('ko-KR')}원)`;
            }
        });
        
        // 4. 가계부 지출 내역 원화 환산 강제 새로고침 트리거
        if (typeof window.triggerRenderExpenses === 'function') {
            window.triggerRenderExpenses();
        }
}
fetchExchangeRateAndCalculate();

// 10. 토글 열림 시 지도 새로고침 로직
document.addEventListener('DOMContentLoaded', () => {
    const detailsEls = document.querySelectorAll('details');
    detailsEls.forEach(detail => {
        detail.addEventListener('toggle', (e) => {
            if (detail.open) {
                // 펼친 카드 안에 숙소 지도가 있으면 새로고침 (접힌 상태에서 만든 지도는 크기가 0이라 깨짐)
                Object.entries(stayMaps).forEach(([mapId, stayMap]) => {
                    if (detail.querySelector(`#${mapId}`)) setTimeout(() => stayMap.invalidateSize(), 50);
                });
                setTimeout(() => initPlaceMaps(detail), 50); // 일정 장소 지도는 처음 펼칠 때 만듦
            }
        });
    });
});
// 11. 구글 스프레드시트 실시간 동기화 가계부 로직 (+ 환율 연동 통합)
document.addEventListener('DOMContentLoaded', () => {
    // 구글 배포 후 받은 웹 앱 URL(exec로 끝나는 주소)은 위 2-2의 SHEET_SCRIPT_URL 한 곳에만 적음
    const SCRIPT_URL = SHEET_SCRIPT_URL;
    
    const form = document.getElementById('expense-form');
    const expenseList = document.getElementById('expense-list');
    const balanceEl = document.getElementById('budget-balance');
    const spentEl = document.getElementById('budget-spent');
    const progressEl = document.getElementById('budget-progress');
    const submitBtn = form ? form.querySelector('button[type="submit"]') : null;

    // 카테고리별 이모지 설정
    const categoryIcons = {
        '교통': '✈️', '숙박': '🏠', '식비': '🍔', '액티비티': '⚽', '기타': '🛒'
    };

    let expenses = []; // 불러온 데이터를 저장할 배열
    let expensesSavedAt = null; // 저장본을 보여주는 중이면 저장 시각
    let expensesRefreshing = false; // 저장본을 먼저 보여주고 최신 목록을 받아오는 중인지

    // 시트는 날짜를 한국 시간 자정(예: 2026-10-06T15:00:00.000Z = 10월 7일)으로 돌려줌
    // 기기 시간대로 읽으면 핀란드에서는 하루 전 날짜가 되므로 한국 시간 기준 'YYYY-MM-DD'로 바꿔서 씀
    const toSeoulDateKey = (date) => new Date(date).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

    // 지출 내용은 사용자가 입력한 글자라 HTML로 해석되지 않게 이스케이프해서 출력
    const escapeHtml = (text) => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // 폼 날짜 입력칸 기본값을 오늘 날짜로 세팅 (toISOString은 UTC 기준이라 새벽에 어제 날짜가 됨 → 현지 날짜 사용)
    const today = toDateKey(new Date());
    const dateInput = document.getElementById('exp-date');
    if (dateInput) dateInput.value = today;
    // 날짜가 바뀌면 새 날짜로 (직접 고른 날짜는 그대로 둠)
    document.addEventListener('daychanged', (e) => {
        if (dateInput && dateInput.value === e.detail.from) dateInput.value = e.detail.to;
    });

    // 하루 묶음: 직접 펼치거나 접은 날짜 { 'YYYY-MM-DD' → 펼침 여부 } (없으면 가장 최근 날짜만 펼침)
    // 환율이나 목록이 새로 와서 다시 그려도 유지되고, 앱을 새로 열면 처음 상태로 돌아감
    const openDays = new Map();
    expenseList.addEventListener('click', (e) => {
        const summary = e.target.closest('summary');
        if (summary) openDays.set(summary.parentElement.dataset.expenseDay, !summary.parentElement.open); // 누른 순간은 바뀌기 전 상태
    });

    // '1월 2일 (토)' (올해가 아니면 연도도 표시)
    function formatDayLabel(key) {
        const date = new Date(`${key}T00:00:00`);
        if (isNaN(date)) return '날짜 없음';
        const year = date.getFullYear() === new Date().getFullYear() ? '' : `${date.getFullYear()}년 `;
        return `${year}${date.getMonth() + 1}월 ${date.getDate()}일 (${'일월화수목금토'[date.getDay()]})`;
    }

    // 하루 묶음 내용: 제목 줄(날짜, 건수, 합계) + 그날의 지출들
    function renderExpenseDay(key, list) {
        const total = list.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);
        const krw = Math.round(total * currentEurToKrw / 100) * 100;
        return `
            <summary class="flex justify-between items-center gap-3 p-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <div>
                    <p class="font-bold text-sm text-gray-800 dark:text-gray-200">${formatDayLabel(key)}</p>
                    <p class="text-[10px] text-gray-500">${list.length}건 · 약 ${krw.toLocaleString('ko-KR')}원</p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <span class="font-bold text-red-500">-€${total.toFixed(2)}</span>
                    <span class="text-gray-400 text-xs transition-transform duration-300 group-open:rotate-180">▼</span>
                </div>
            </summary>
            ${list.map(exp => `
            <div data-expense-id="${escapeHtml(exp.id)}" class="flex justify-between items-center gap-3 px-3 py-2.5 border-t border-gray-100 dark:border-gray-700 cursor-pointer hover:bg-gray-50 dark:hover:bg-nordic-950 transition-colors">
                <div class="flex items-center gap-3 min-w-0">
                    <span class="text-xl w-7 shrink-0 text-center">${categoryIcons[exp.category] || '💸'}</span>
                    <div class="min-w-0">
                        <p class="text-sm text-gray-800 dark:text-gray-200 break-words">${escapeHtml(exp.desc)}</p>
                        <p class="text-[10px] text-gray-500">${escapeHtml(exp.category)}</p>
                    </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <span class="text-sm font-medium text-red-500">-€${parseFloat(exp.amount).toFixed(2)}</span>
                    <span class="text-gray-300 dark:text-gray-600">›</span>
                </div>
            </div>`).join('')}`;
    }

    // [핵심 1] 화면 렌더링 함수 (renderExpenses)
    function renderExpenses() {
        expenseList.innerHTML = !expensesSavedAt ? ''
            : expensesRefreshing
                ? `<p class="text-center text-xs text-gray-400 py-1">🔄 최신 내역 불러오는 중 · ${formatSavedAt(expensesSavedAt)} 저장본 표시 중</p>`
                : `<p class="text-center text-xs text-gray-400 py-1">📴 오프라인 · ${formatSavedAt(expensesSavedAt)}에 저장된 내역이에요</p>`;
        let totalSpent = 0;

        // 지출 내역을 최신 날짜순으로 정렬
        // 날짜 최신 순 → 같은 날짜면 나중에 입력한 것부터 (id = 입력한 순간의 Date.now())
        // id가 숫자가 아니면 시트에서 아래쪽(나중에 추가된) 행이 먼저
        const enteredAt = (exp) => Number(exp.id) || 0;
        const sortedExpenses = expenses.map((exp, row) => ({ exp, row }))
            .sort((a, b) => new Date(b.exp.date) - new Date(a.exp.date) || enteredAt(b.exp) - enteredAt(a.exp) || b.row - a.row)
            .map(({ exp }) => exp);

        // 1. 가계부 탭의 전체 리스트 그리기
        if (sortedExpenses.length === 0) {
            // 비밀번호가 없으면 내역을 못 불러온 것이므로 비밀번호 안내 (환율 로딩 후 다시 그려질 때도 유지)
            expenseList.innerHTML += getKey()
                ? `<p class="text-center text-sm text-gray-400 py-4">아직 기록된 지출이 없거나 데이터를 불러오는 중입니다.</p>`
                : `<p class="text-center text-sm text-gray-400 py-4">가계부 비밀번호를 입력하면 지출 내역을 불러와요. 🔒</p>`;
        } else {
            // 날짜별로 모음 (정렬된 순서 그대로라 최신 날짜가 먼저)
            const days = new Map();
            sortedExpenses.forEach(exp => {
                totalSpent += parseFloat(exp.amount) || 0;
                const key = toSeoulDateKey(exp.date);
                days.set(key, [...(days.get(key) || []), exp]);
            });
            const newestKey = days.keys().next().value;
            days.forEach((list, key) => {
                const day = document.createElement('details');
                day.className = "group bg-white dark:bg-nordic-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden";
                day.dataset.expenseDay = key;
                day.open = openDays.has(key) ? openDays.get(key) : key === newestKey;
                day.innerHTML = renderExpenseDay(key, list);
                expenseList.appendChild(day);
            });
        }
        // 2. 예산 요약 영역 업데이트 (가계부 탭 + 메인 탭 동시 업데이트)
        const totalBudget = getBudgetTotal(); // data/budget.js 예산 계획표 합계 (현지 통화 항목은 현재 환율로 환산)
        const remaining = totalBudget - totalSpent;
        const percentage = Math.max(0, (remaining / totalBudget) * 100);

        // 가계부 탭 요소
        if (balanceEl) balanceEl.textContent = `€${remaining.toFixed(2)}`;
        if (spentEl) spentEl.textContent = `€${totalSpent.toFixed(2)}`;
        if (progressEl) progressEl.style.width = `${percentage}%`;

        // 메인 탭 위젯 요소 가져오기
        const mainBalanceEl = document.getElementById('main-budget-balance');
        const mainProgressEl = document.getElementById('main-budget-progress');
        const mainBalanceKrwEl = document.getElementById('main-budget-balance-krw');

        // 메인 탭 유로 및 프로그레스 바 갱신
        if (mainBalanceEl) mainBalanceEl.textContent = `€${remaining.toFixed(2)}`;
        if (mainProgressEl) mainProgressEl.style.width = `${percentage}%`;

        // 3. 원화(KRW) 및 파운드(GBP) 환산 금액 병기 업데이트
        const balanceKrwEl = document.getElementById('budget-balance-krw');
        const spentKrwEl = document.getElementById('budget-spent-krw');

        // 잔액 계산
        const rawBalanceKrw = remaining * currentEurToKrw;
        const roundedBalanceKrw = Math.round(rawBalanceKrw / 100) * 100;
        const balanceGbp = (remaining * CURRENCIES.GBP.rate).toFixed(2);
        const formattedBalance = `(약 ${roundedBalanceKrw.toLocaleString('ko-KR')}원 / £${balanceGbp})`;

        // 총 지출 계산
        const rawSpentKrw = totalSpent * currentEurToKrw;
        const roundedSpentKrw = Math.round(rawSpentKrw / 100) * 100;
        const spentGbp = (totalSpent * CURRENCIES.GBP.rate).toFixed(2);
        const formattedSpent = `(약 ${roundedSpentKrw.toLocaleString('ko-KR')}원 / £${spentGbp})`;

        if (balanceKrwEl) balanceKrwEl.textContent = formattedBalance;
        if (spentKrwEl) spentKrwEl.textContent = formattedSpent;
        if (mainBalanceKrwEl) mainBalanceKrwEl.textContent = formattedBalance;

        if (percentage < 20) {
            if (progressEl) progressEl.classList.replace('bg-emerald-400', 'bg-red-500');
            if (mainProgressEl) mainProgressEl.classList.replace('bg-emerald-400', 'bg-red-500');
        } else {
            if (progressEl) progressEl.classList.replace('bg-red-500', 'bg-emerald-400');
            if (mainProgressEl) mainProgressEl.classList.replace('bg-red-500', 'bg-emerald-400');
        }

        // 4. 메인 탭 위젯: 최근 지출 3건 렌더링 추가
        const mainRecentEl = document.getElementById('main-recent-expenses');
        if (mainRecentEl) {
            mainRecentEl.innerHTML = ''; // 초기화

            if (sortedExpenses.length === 0) {
                mainRecentEl.innerHTML = `<p class="text-xs text-gray-400 py-1">최근 지출 내역이 없습니다.</p>`;
            } else {
                // 배열에서 앞에서부터 3개만 잘라서 가져옴 (slice)
                const recentThree = sortedExpenses.slice(0, 3);
                
                recentThree.forEach(exp => {
                    const row = document.createElement('div');
                    row.className = "flex justify-between items-center text-sm py-1";
                    
                    // 제목이 너무 길면 말줄임표 처리 (truncate)
                    row.innerHTML = `
                        <div class="flex items-center gap-2 overflow-hidden">
                            <span class="text-base">${categoryIcons[exp.category] || '💸'}</span>
                            <span class="text-gray-700 dark:text-gray-300 truncate w-32 md:w-48 text-xs font-medium">${escapeHtml(exp.desc)}</span>
                        </div>
                        <span class="font-bold text-red-500 text-xs">-€${parseFloat(exp.amount).toFixed(2)}</span>
                    `;
                    mainRecentEl.appendChild(row);
                });
            }
        }
        // 3. 카테고리별 지출 막대 (유로 기준, render.js의 renderExpenseBars)
        const totals = { '교통': 0, '숙박': 0, '식비': 0, '액티비티': 0, '기타': 0 };
        expenses.forEach(exp => {
            const amt = parseFloat(exp.amount) || 0;
            if (amt > 0) totals[totals[exp.category] !== undefined ? exp.category : '기타'] += amt; // 모르는 카테고리는 기타로
        });
        renderInto('expense-chart', renderExpenseBars(totals));
    }

    // -----------------------------------------------------
    // [외부 연동 연결고리]
    // 환율 API가 로드된 직후 금액을 다시 계산하게끔 전역 함수로 열어둠
    // -----------------------------------------------------
    window.triggerRenderExpenses = renderExpenses;

    // -----------------------------------------------------
    // [핵심 2] 구글 시트 연결 (비밀번호 + 읽기)
    // -----------------------------------------------------
    // 비밀번호는 사이트 코드(GitHub 공개)에 넣지 않고, 기기마다 처음 한 번 입력받아 저장
    const KEY_STORAGE = 'expenseKey';
    const getKey = () => { try { return localStorage.getItem(KEY_STORAGE) || ''; } catch (e) { return ''; } };
    const setKey = (key) => { try { key ? localStorage.setItem(KEY_STORAGE, key) : localStorage.removeItem(KEY_STORAGE); } catch (e) {} };

    class AuthError extends Error {}

    const keyCard = document.getElementById('expense-key-card');
    const keyMessage = document.getElementById('expense-key-message');
    const keyForm = document.getElementById('expense-key-form');
    const keyInput = document.getElementById('expense-key-input');

    function showKeyCard(message) {
        keyMessage.textContent = message;
        keyCard.hidden = false;
    }

    // 비밀번호가 틀렸을 때: 저장된 비밀번호를 지우고 다시 입력받기
    function handleAuthError() {
        setKey('');
        showKeyCard('비밀번호가 맞지 않아요. 다시 입력해 주세요.');
    }

    async function loadExpenses() {
        const response = await fetch(`${SCRIPT_URL}?key=${encodeURIComponent(getKey())}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (!Array.isArray(data)) {
            if (data && data.message === 'unauthorized') throw new AuthError('비밀번호 불일치');
            throw new Error('시트 응답 형식이 올바르지 않음');
        }
        useLatestExpenses(data);
        return data;
    }

    // 시트에서 받은 최신 목록을 기기에 저장 (오프라인/즉시 표시용)
    function useLatestExpenses(list) {
        saveSnapshot('expenses', list);
        expensesSavedAt = null;
        expensesRefreshing = false;
    }

    async function fetchExpenses() {
        if (!SCRIPT_URL.includes("script.google.com")) return; // URL 세팅 안 했을 때 멈춤
        if (!getKey()) {
            showKeyCard('이 기기에서 처음 한 번만 입력하면 돼요.');
            expenseList.innerHTML = `<p class="text-center text-sm text-gray-400 py-4">가계부 비밀번호를 입력하면 지출 내역을 불러와요. 🔒</p>`;
            return;
        }
        keyCard.hidden = true;

        // 저장본이 있으면 먼저 바로 보여주고, 최신 목록은 뒤에서 받아와 교체 (시트 응답은 1~3초 걸림)
        const cached = loadSnapshot('expenses');
        if (cached) {
            expenses = cached.data;
            expensesSavedAt = cached.savedAt;
            expensesRefreshing = true;
            renderExpenses();
        } else {
            expenseList.innerHTML = `<p class="text-center text-sm text-gray-400 py-4">구글 시트에서 데이터를 불러오는 중... ⏳</p>`;
        }

        try {
            expenses = await loadExpenses();
            renderExpenses();
        } catch (error) {
            console.error("데이터 로드 실패:", error);
            expensesRefreshing = false;
            if (error instanceof AuthError) {
                handleAuthError();
                expenseList.innerHTML = `<p class="text-center text-sm text-gray-400 py-4">가계부 비밀번호를 입력하면 지출 내역을 불러와요. 🔒</p>`;
                return;
            }
            const snapshot = loadSnapshot('expenses');
            if (snapshot) {
                expenses = snapshot.data;
                expensesSavedAt = snapshot.savedAt;
                renderExpenses();
                return;
            }
            expenseList.innerHTML = `<p class="text-center text-sm text-red-400 py-4">오프라인 상태이거나 데이터를 불러오지 못했습니다.</p>`;
        }
    }

    keyForm.addEventListener('submit', (e) => {
        e.preventDefault();
        setKey(keyInput.value.trim());
        keyInput.value = '';
        fetchExpenses();
        syncNow(); // 기기 기록도 바로 시트와 맞춤
        loadVideos(); // 추천 영상도
    });

    // -----------------------------------------------------
    // [핵심 3] 시트에 추가/수정/삭제 보내기 (공통)
    // -----------------------------------------------------
    // 쓰기 전에 확인: URL 미설정, 오프라인, 비밀번호 없음이면 막음
    function canWrite() {
        if (!SCRIPT_URL.includes("script.google.com")) {
            alert("구글 웹 앱 URL이 설정되지 않았습니다. 앱스 스크립트 주소를 붙여넣어 주세요.");
            return false;
        }
        if (!navigator.onLine) {
            alert("오프라인 상태라 저장할 수 없어요. 인터넷이 연결되면 다시 시도해 주세요.");
            return false;
        }
        if (!getKey()) {
            showKeyCard('먼저 가계부 비밀번호를 입력해 주세요.');
            alert("먼저 가계부 비밀번호를 입력해 주세요.");
            return false;
        }
        return true;
    }

    // 옛 Apps Script는 수정/삭제 요청도 "새 줄 추가"로 처리해 버리므로, 수정/삭제 전에 버전을 확인
    // 한 번 확인되면 기기에 기억해서 다음부터는 요청 없이 바로 진행
    const VERSION_STORAGE = 'expenseScriptVersion';
    let scriptSupportsEdit = (() => { try { return Number(localStorage.getItem(VERSION_STORAGE)) >= 2; } catch (e) { return false; } })();
    async function ensureScriptSupportsEdit() {
        if (scriptSupportsEdit) return true;
        try {
            const data = await (await fetch(`${SCRIPT_URL}?action=version`)).json();
            scriptSupportsEdit = !Array.isArray(data) && data.version >= 2;
            if (scriptSupportsEdit) { try { localStorage.setItem(VERSION_STORAGE, String(data.version)); } catch (e) {} }
        } catch (error) {
            console.error("Apps Script 버전 확인 실패:", error);
            alert("구글 시트 연결을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.");
            return false;
        }
        if (!scriptSupportsEdit) alert("구글 시트의 Apps Script가 아직 옛 버전이에요. 새 버전으로 배포한 뒤 다시 시도해 주세요.");
        return scriptSupportsEdit;
    }

    // 응답만으로는 실제 반영 여부를 알 수 없음 (스크립트 오류도 200으로 올 수 있음)
    // → 반영 후의 최신 목록으로 isApplied(최신 목록)를 확인
    //   시트가 저장 응답에 목록(expenses)을 담아 주면 그걸 바로 쓰고, 아니면 한 번 더 읽어옴
    async function sendToSheet(payload, isApplied) {
        let postError = null;
        let latest = null;
        try {
            const response = await fetch(SCRIPT_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ ...payload, key: getKey() })
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const result = await response.json().catch(() => null);
            if (result && result.message === 'unauthorized') throw new AuthError('비밀번호 불일치');
            if (result && Array.isArray(result.expenses)) {
                latest = result.expenses;
                useLatestExpenses(latest);
            }
        } catch (error) {
            if (error instanceof AuthError) throw error;
            postError = error;
        }

        if (!latest) latest = await loadExpenses();
        if (!isApplied(latest)) throw postError || new Error('시트에 반영되지 않음');
        expenses = latest;
        renderExpenses();
    }

    // 버튼을 "처리 중" 상태로 바꾼 채 작업 실행. 실패하면 알림만 띄우고 입력 내용은 그대로 둠
    async function runWithButton(button, busyText, task, failMessage) {
        const originalText = button.innerText;
        button.innerText = busyText;
        button.disabled = true;
        button.classList.add('opacity-70');
        try {
            await task();
            return true;
        } catch (error) {
            console.error("구글 시트 저장 실패:", error);
            if (error instanceof AuthError) {
                handleAuthError();
                alert("가계부 비밀번호가 맞지 않아요. 비밀번호를 다시 입력해 주세요.");
            } else {
                alert(failMessage);
            }
            return false;
        } finally {
            button.innerText = originalText;
            button.disabled = false;
            button.classList.remove('opacity-70');
        }
    }

    // 유로가 아닌 통화는 유로로 환산해서 저장하고, 실제 결제한 현지 금액은 내용 뒤에 "(£12.00)", "(SEK 120.00)", "(₩15000.00)"처럼 남김
    const ORIGINAL_SUFFIX = /\s*\((£|₩|[A-Z]{3} )([\d.]+)\)$/;
    const withOriginal = (desc, currency, amountText) =>
        currency === 'EUR' ? desc : `${desc} (${CURRENCIES[currency].prefix}${amountText})`;
    // 내용 뒤의 현지 금액 기록을 읽음 → { desc, currency, amountText } (기록이 없거나 모르는 통화면 null)
    function parseOriginal(expense) {
        const match = String(expense.desc).match(ORIGINAL_SUFFIX);
        const currency = match && Object.keys(CURRENCIES).find(code => CURRENCIES[code].prefix === match[1]);
        if (!currency) return null;
        return { desc: String(expense.desc).replace(ORIGINAL_SUFFIX, ''), currency, amountText: parseFloat(match[2]).toFixed(2) };
    }

    // 새 지출 추가
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!canWrite()) return;

            const currency = document.getElementById('exp-currency').value;
            const amount = parseFloat(document.getElementById('exp-amount').value);
            const desc = document.getElementById('exp-desc').value;

            const newExpense = {
                id: Date.now(),
                date: document.getElementById('exp-date').value,
                category: document.getElementById('exp-category').value,
                desc: withOriginal(desc, currency, amount.toFixed(2)),
                amount: toEur(amount, currency) // 무조건 유로(EUR) 기준으로 저장
            };

            openDays.set(newExpense.date, true); // 방금 넣은 지출이 보이게 그 날짜를 펼침
            const saved = await runWithButton(submitBtn, "전송 중... 🚀",
                () => sendToSheet({ action: 'add', ...newExpense },
                    latest => latest.some(exp => String(exp.id) === String(newExpense.id))),
                "저장하지 못했습니다. 입력한 내용은 그대로 남겨 두었으니 잠시 후 다시 시도해 주세요.");

            if (saved) {
                document.getElementById('exp-desc').value = '';
                document.getElementById('exp-amount').value = '';
                document.getElementById('exp-currency').value = 'EUR'; // 폼 리셋 후 통화는 EUR로 복구
            }
        });
    }

    // -----------------------------------------------------
    // [핵심 4] 지출 수정/삭제 창 (지출 내역 카드를 누르면 열림)
    // -----------------------------------------------------
    const editModal = document.getElementById('expense-edit-modal');
    const editForm = document.getElementById('expense-edit-form');
    const editDate = document.getElementById('edit-date');
    const editCategory = document.getElementById('edit-category');
    const editDesc = document.getElementById('edit-desc');
    const editCurrency = document.getElementById('edit-currency');
    const editAmount = document.getElementById('edit-amount');
    const saveBtn = document.getElementById('expense-save-btn');
    const deleteBtn = document.getElementById('expense-delete-btn');
    editCategory.innerHTML = document.getElementById('exp-category').innerHTML; // 카테고리 목록은 추가 폼과 똑같이

    let editing = null; // 수정 중인 지출과 수정 전 통화/금액 { expense, currency, amountText }

    function openEditModal(expense) {
        const original = parseOriginal(expense);
        const currency = original ? original.currency : 'EUR';
        const amountText = original ? original.amountText : parseFloat(expense.amount).toFixed(2);
        editing = { expense, currency, amountText };

        editDate.value = toSeoulDateKey(expense.date);
        editCategory.value = expense.category;
        editDesc.value = original ? original.desc : expense.desc;
        editCurrency.value = currency;
        editAmount.value = amountText;
        resetDeleteButton();
        editModal.hidden = false;
    }

    function closeEditModal() {
        editModal.hidden = true;
        editing = null;
    }

    expenseList.addEventListener('click', (e) => {
        const card = e.target.closest('[data-expense-id]');
        if (!card) return;
        const expense = expenses.find(exp => String(exp.id) === card.dataset.expenseId);
        if (expense) openEditModal(expense);
    });
    editModal.querySelectorAll('[data-close-edit]').forEach(el => el.addEventListener('click', closeEditModal));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !editModal.hidden) closeEditModal(); });

    // 수정 저장
    editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!editing || !canWrite() || !(await ensureScriptSupportsEdit())) return;

        const { expense } = editing;
        const currency = editCurrency.value;
        const amountText = parseFloat(editAmount.value).toFixed(2);
        const amount = parseFloat(amountText);

        // 통화와 금액을 그대로 두었으면 원래 유로 금액 유지 (환율 변동이나 반올림으로 금액이 바뀌지 않게)
        const eurAmount = currency === editing.currency && amountText === editing.amountText
            ? parseFloat(expense.amount)
            : toEur(amount, currency);

        const desc = editDesc.value.trim();
        const updated = {
            id: expense.id,
            date: editDate.value,
            category: editCategory.value,
            desc: withOriginal(desc, currency, amountText),
            amount: eurAmount
        };
        // 같은 id가 딱 한 줄이고, 그 줄이 보낸 값과 같으면 반영된 것으로 판단
        const isApplied = (latest) => {
            const rows = latest.filter(exp => String(exp.id) === String(updated.id));
            return rows.length === 1
                && toSeoulDateKey(rows[0].date) === updated.date
                && rows[0].category === updated.category
                && String(rows[0].desc) === updated.desc
                && Math.abs(parseFloat(rows[0].amount) - updated.amount) < 0.005;
        };

        if (updated.date !== toSeoulDateKey(expense.date)) openDays.set(updated.date, true); // 날짜를 옮기면 옮긴 날짜를 펼침
        const saved = await runWithButton(saveBtn, "저장 중...",
            () => sendToSheet({ action: 'update', ...updated }, isApplied),
            "수정하지 못했어요. 잠시 후 다시 시도해 주세요.");
        if (saved) closeEditModal();
    });

    // 삭제 (실수 방지를 위해 두 번 눌러야 실행)
    let deleteArmed = false;
    const DELETE_IDLE = ['text-red-600', 'dark:text-red-400'];
    const DELETE_ARMED = ['bg-red-600', 'border-red-600', 'text-white'];

    function resetDeleteButton() {
        deleteArmed = false;
        deleteBtn.innerText = "삭제";
        deleteBtn.classList.remove(...DELETE_ARMED);
        deleteBtn.classList.add(...DELETE_IDLE);
    }

    deleteBtn.addEventListener('click', async () => {
        if (!editing) return;
        if (!deleteArmed) {
            deleteArmed = true;
            deleteBtn.innerText = "한 번 더 누르면 삭제";
            deleteBtn.classList.remove(...DELETE_IDLE);
            deleteBtn.classList.add(...DELETE_ARMED);
            return;
        }
        if (!canWrite() || !(await ensureScriptSupportsEdit())) { resetDeleteButton(); return; }

        const id = editing.expense.id;
        const deleted = await runWithButton(deleteBtn, "삭제 중...",
            () => sendToSheet({ action: 'delete', id },
                latest => !latest.some(exp => String(exp.id) === String(id))),
            "삭제하지 못했어요. 잠시 후 다시 시도해 주세요.");
        if (deleted) closeEditModal();
        else resetDeleteButton();
    });

    // 페이지 시작 시 구글 시트 데이터 1회 불러오기 (연결이 돌아오면 다시 불러올 수 있게 공개)
    window.refreshExpenses = fetchExpenses;
    fetchExpenses();
});

// 12. 핀란드 주차 탭 전환 (탭 클래스 상수는 render.js에 정의)
document.addEventListener('DOMContentLoaded', () => {
    const weekTabs = document.querySelectorAll('.week-tab');
    const weekPanels = document.querySelectorAll('.week-panel');

    weekTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const week = tab.dataset.week;
            weekTabs.forEach(t => {
                t.className = `${WEEK_TAB_BASE} ${t.dataset.week === week ? WEEK_TAB_ACTIVE : WEEK_TAB_INACTIVE}`;
            });
            weekPanels.forEach(panel => { panel.hidden = panel.dataset.week !== week; });
            initPlaceMaps(document.getElementById('finland-weeks')); // 새 주차의 펼쳐진 카드 속 장소 지도
        });
    });
});

// 12-1. 헬싱키/스톡홀름 Day 탭 전환 (render.js의 renderDayTabs)
function selectDayTab(tab) {
    const box = tab.closest('[data-day-tabs]');
    box.querySelectorAll('[data-day-tab]').forEach(t => t.setAttribute('aria-selected', String(t === tab)));
    box.querySelectorAll('[data-day-panel]').forEach(panel => { panel.hidden = panel.dataset.dayPanel !== tab.dataset.dayTab; });
    return box;
}
document.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-day-tab]');
    if (!tab) return;
    const box = selectDayTab(tab);
    // 아래로 내려가 있었으면 탭 줄이 보이게 올려 줌 (헤더 높이만큼 여유)
    if (box.getBoundingClientRect().top < 80) window.scrollTo({ top: window.scrollY + box.getBoundingClientRect().top - 90, behavior: 'smooth' });
    // 숨어 있던 지도는 크기가 0이라 보일 때 다시 맞춤 (장소 지도는 처음 보일 때 만듦)
    Object.entries(stayMaps).forEach(([mapId, stayMap]) => {
        if (box.querySelector(`#${mapId}`)) setTimeout(() => stayMap.invalidateSize(), 50);
    });
    setTimeout(() => initPlaceMaps(box), 50);
});

// 12-2. 일상 탭 날짜 맞바꾸기: 카드의 '🔄 다른 날과 바꾸기' → 날짜 고르기 팝업 → 두 날의 일정을 통째로 맞바꿈
// 바꾼 기록은 render.js의 finlandSwaps ('finlandSwaps' 키, 기기 동기화됨), data/finland.js 원본은 그대로
const swapModal = document.getElementById('swap-modal');
let swapFrom = null;

function saveFinlandSwaps() {
    // 제자리로 돌아온 날, 빈 날끼리 바뀐 날은 기록에서 뺌 (보이는 건 똑같고 🔄 배지만 사라짐)
    Object.keys(finlandSwaps).forEach(key => {
        if (finlandSwaps[key] === key || (!finlandHasContent(key) && !finlandHasContent(finlandSwaps[key]))) delete finlandSwaps[key];
    });
    try {
        if (Object.keys(finlandSwaps).length) localStorage.setItem(FINLAND_SWAP_KEY, JSON.stringify(finlandSwaps));
        else localStorage.removeItem(FINLAND_SWAP_KEY);
    } catch (e) {}
    localChanged(FINLAND_SWAP_KEY);
}

// 바뀐 날짜 카드만 다시 그림 (펼침 상태 유지, 장소 지도는 펼칠 때 만듦)
function refreshFinlandDays(keys, flash = []) {
    const todayKey = toDateKey(new Date());
    keys.forEach(key => {
        const old = document.querySelector(`#finland-weeks details[data-date="${key}"]`);
        if (!old) return;
        old.insertAdjacentHTML('afterend', renderFinlandDay(parseDate(key), todayKey));
        const fresh = old.nextElementSibling;
        fresh.open = old.open;
        old.remove();
        fresh.addEventListener('toggle', () => { if (fresh.open) setTimeout(() => initPlaceMaps(fresh), 50); });
        if (fresh.open) setTimeout(() => initPlaceMaps(fresh), 50);
        if (flash.includes(key)) { // 바뀐 곳을 잠깐 보라색으로
            fresh.classList.add('bg-violet-50', 'dark:bg-violet-900/20');
            setTimeout(() => fresh.classList.remove('bg-violet-50', 'dark:bg-violet-900/20'), 1500);
        }
    });
    highlightNow();
}

function swapFinlandDays(a, b) {
    const sourceA = finlandSourceOf(a);
    finlandSwaps[a] = finlandSourceOf(b);
    finlandSwaps[b] = sourceA;
    saveFinlandSwaps();
    refreshFinlandDays([a, b], [a, b]);
}

function openSwapPicker(key) {
    swapFrom = key;
    const day = getFinlandDay(key);
    document.getElementById('swap-title').textContent = `🔄 ${formatShortDate(parseDate(key))} 일정 바꾸기`;
    document.getElementById('swap-sub').textContent = `${day.title || '일정 없음'} → 맞바꿀 날짜를 고르세요`;
    document.getElementById('swap-body').innerHTML = renderSwapPicker(key);
    swapModal.hidden = false;
    document.body.style.overflow = 'hidden';
    swapModal.querySelector('[data-swap-self]')?.scrollIntoView({ block: 'center' });
}
function closeSwapPicker() {
    if (swapModal.hidden) return;
    swapModal.hidden = true;
    document.body.style.overflow = '';
}

document.addEventListener('click', (e) => {
    const open = e.target.closest('[data-swap-open]');
    const reset = e.target.closest('[data-swap-reset]');
    if (open) openSwapPicker(open.dataset.swapOpen);
    if (reset) {
        // 이 날의 원래 일정이 지금 가 있는 날과 다시 맞바꿈
        const key = reset.dataset.swapReset;
        const holder = Object.keys(finlandSwaps).find(k => finlandSwaps[k] === key);
        if (holder) swapFinlandDays(key, holder);
    }
});
swapModal.addEventListener('click', (e) => {
    const to = e.target.closest('[data-swap-to]');
    if (to) {
        swapFinlandDays(swapFrom, to.dataset.swapTo);
        closeSwapPicker();
    } else if (e.target.closest('[data-swap-reset-all]')) {
        if (!confirm('바꾼 날짜를 모두 원래대로 돌릴까요?')) return;
        const keys = Object.keys(finlandSwaps);
        finlandSwaps = {};
        saveFinlandSwaps();
        refreshFinlandDays(keys, keys);
        closeSwapPicker();
    } else if (e.target.closest('[data-swap-close]')) {
        closeSwapPicker();
    }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSwapPicker(); });
// 다른 기기에서 바꾼 것을 받아 오면 다시 그림
document.addEventListener('syncapplied', (e) => {
    if (!e.detail.includes(FINLAND_SWAP_KEY)) return;
    const before = Object.keys(finlandSwaps);
    finlandSwaps = loadFinlandSwaps();
    refreshFinlandDays([...new Set([...before, ...Object.keys(finlandSwaps)])]);
});

// 12-3. 일상 탭 '＋ 일정 추가': 장소 추천(data/tampere_places.js)에서 고르거나 직접 적어서 그날에 추가
// 추가한 일정은 render.js의 finlandPlans ('finlandPlans' 키, 기기 동기화됨)에 원래 날짜 기준으로 저장
const planModal = document.getElementById('plan-modal');
let planDate = null;
let planAutoTitle = ''; // 장소를 골라 자동으로 채운 제목 (다른 장소를 고르면 바꿔 줌, 직접 고친 제목은 그대로)

const allFinlandKeys = () => [...document.querySelectorAll('#finland-weeks details[data-date]')].map(el => el.dataset.date);
function saveFinlandPlans() {
    Object.keys(finlandPlans).forEach(key => { if (!finlandPlans[key].length) delete finlandPlans[key]; });
    try {
        if (Object.keys(finlandPlans).length) localStorage.setItem(FINLAND_PLAN_KEY, JSON.stringify(finlandPlans));
        else localStorage.removeItem(FINLAND_PLAN_KEY);
    } catch (e) {}
    localChanged(FINLAND_PLAN_KEY);
}

function openPlanForm(key) {
    planDate = key;
    planAutoTitle = '';
    document.getElementById('plan-title').textContent = `＋ ${formatShortDate(parseDate(key))} 일정 추가`;
    document.getElementById('plan-body').innerHTML = renderPlanForm();
    planModal.hidden = false;
    document.body.style.overflow = 'hidden';
    initPlanMap();
}
function closePlanForm() {
    if (planModal.hidden) return;
    removePlanMap();
    planModal.hidden = true;
    document.body.style.overflow = '';
}

// 팝업 지도: 핀을 누르면 목록에서 그 장소가 골라지고, 목록에서 고르면 지도가 그 핀으로 이동
let planMap = null;
let planMarkers = {}; // 장소 id → 핀
let planVisits = {}; // 장소 id → 지금까지 방문 횟수 (핀 모서리 숫자)
function removePlanMap() {
    if (planMap) planMap.remove();
    planMap = null;
    planMarkers = {};
}
function planPinIcon(place, picked) {
    const size = picked ? 36 : 26;
    const visits = planVisits[place.id];
    return L.divIcon({
        html: `<span class="flex items-center justify-center w-full h-full rounded-full bg-white shadow ${picked ? 'text-xl ring-4 ring-emerald-500' : 'text-sm ring-1 ring-gray-300'}">${place.icon || '📍'}</span>${visits ? `<span class="absolute -top-1.5 -right-1.5 min-w-[1rem] h-4 px-1 flex items-center justify-center rounded-full bg-emerald-600 text-white text-[10px] font-bold">${visits}</span>` : ''}`,
        className: 'bg-transparent border-0',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2]
    });
}
function initPlanMap() {
    removePlanMap();
    const el = document.getElementById('plan-map');
    if (!el) return;
    if (typeof L === 'undefined') { el.parentElement.style.display = 'none'; return; } // 지도를 못 불러오면 목록만
    planMap = L.map(el, { scrollWheelZoom: false }).setView(TAMPERE_HOME, 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        crossOrigin: true, // 서비스 워커 타일 저장용
        attribution: '&copy; OpenStreetMap'
    }).addTo(planMap);
    L.marker(TAMPERE_HOME, {
        icon: L.divIcon({ html: '<div style="font-size: 22px; text-shadow: 0 2px 4px rgba(0,0,0,0.5);">🏠</div>', className: 'bg-transparent border-0', iconSize: [26, 26], iconAnchor: [13, 13] }),
        interactive: false, keyboard: false, zIndexOffset: 500
    }).addTo(planMap);
    planVisits = placeVisitCounts();
    TAMPERE_PLACES.filter(place => place.coords).forEach(place => {
        planMarkers[place.id] = L.marker(place.coords, { icon: planPinIcon(place, false), title: place.name })
            .on('click', () => pickPlanPlace(place.id, true))
            .addTo(planMap);
    });
}

// 장소 고르기 (이미 고른 장소면 취소), fromMap: 지도 핀을 눌렀으면 목록도 그 장소로 스크롤
function pickPlanPlace(id, fromMap) {
    const form = planModal.querySelector('[data-plan-form]');
    const before = form.elements.place.value;
    const picked = before !== id;
    planModal.querySelectorAll('[data-plan-place]').forEach(b => b.setAttribute('aria-pressed', String(picked && b.dataset.planPlace === id)));
    form.elements.place.value = picked ? id : '';
    const title = form.elements.title;
    if (!title.value.trim() || title.value === planAutoTitle) {
        planAutoTitle = picked ? TAMPERE_PLACE_BY_ID[id].name : '';
        title.value = planAutoTitle;
    }

    const last = planMarkers[before];
    if (last) last.unbindTooltip().setIcon(planPinIcon(TAMPERE_PLACE_BY_ID[before], false)).setZIndexOffset(0);
    const marker = planMarkers[id];
    if (picked && marker) {
        marker.setIcon(planPinIcon(TAMPERE_PLACE_BY_ID[id], true)).setZIndexOffset(1000)
            .bindTooltip(TAMPERE_PLACE_BY_ID[id].name + (planVisits[id] ? ` · ${planVisits[id]}회 방문` : ''), { permanent: true, direction: 'top', offset: [0, -18] });
        planMap.setView(marker.getLatLng(), fromMap ? planMap.getZoom() : Math.max(planMap.getZoom(), 14));
    }
    if (picked && fromMap) {
        const list = planModal.querySelector('[data-plan-list]');
        const row = list.querySelector(`[data-plan-place="${id}"]`);
        list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
    }
}

// 분류 칩 + 검색어로 목록과 지도 핀을 같이 거르기 (moveMap: 남은 핀이 다 보이게 지도 이동)
function filterPlanPlaces(moveMap) {
    const search = planModal.querySelector('[data-plan-search]');
    const word = search ? search.value.trim().toLowerCase() : '';
    const chip = planModal.querySelector('[data-plan-filter][aria-pressed="true"]');
    const category = chip ? chip.dataset.planFilter : '';
    const shown = [];
    planModal.querySelectorAll('[data-plan-place]').forEach(b => {
        const visible = (!word || b.dataset.search.includes(word)) && (!category || b.dataset.category === category);
        b.style.display = visible ? '' : 'none';
        const marker = planMarkers[b.dataset.planPlace];
        if (!marker) return;
        if (visible) { marker.addTo(planMap); shown.push(marker.getLatLng()); } else marker.remove();
    });
    planModal.querySelectorAll('[data-plan-category]').forEach(label => {
        let next = label.nextElementSibling, visible = false;
        while (next && next.matches('[data-plan-place]')) { if (next.style.display !== 'none') visible = true; next = next.nextElementSibling; }
        label.style.display = visible ? '' : 'none';
    });
    if (!moveMap || !planMap) return;
    if (!word && !category) planMap.setView(TAMPERE_HOME, 13); // 전체는 외곽까지 넣으면 너무 작아져서 도심 중심으로
    else if (shown.length) planMap.fitBounds(L.latLngBounds(shown), { padding: [24, 24], maxZoom: 15 });
}

document.addEventListener('click', (e) => {
    const open = e.target.closest('[data-plan-open]');
    const del = e.target.closest('[data-plan-delete]');
    if (open) openPlanForm(open.dataset.planOpen);
    if (del && confirm('이 일정을 지울까요?')) {
        const [source, id] = del.dataset.planDelete.split('|');
        finlandPlans[source] = (finlandPlans[source] || []).filter(item => item.id !== id);
        saveFinlandPlans();
        // 지워서 빈 날끼리 바뀐 상태가 되면 🔄 배지도 정리
        if (Object.keys(finlandSwaps).some(k => !finlandHasContent(k) && !finlandHasContent(finlandSwaps[k]))) saveFinlandSwaps();
        refreshFinlandDays(allFinlandKeys()); // 방문 횟수가 다른 날에도 보여서 전부 다시 그림
    }
});

planModal.addEventListener('click', (e) => {
    const placeButton = e.target.closest('[data-plan-place]');
    const chip = e.target.closest('[data-plan-filter]');
    if (placeButton) {
        pickPlanPlace(placeButton.dataset.planPlace, false);
    } else if (chip) {
        planModal.querySelectorAll('[data-plan-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === chip)));
        filterPlanPlaces(true);
        planModal.querySelector('[data-plan-list]').scrollTop = 0;
    } else if (e.target.closest('[data-plan-close]')) {
        closePlanForm();
    }
});
// 장소가 많을 때 검색 (이름·묶음·설명)
planModal.addEventListener('input', (e) => {
    if (e.target.matches('[data-plan-search]')) filterPlanPlaces(true);
});
planModal.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;
    const place = form.elements.place.value;
    const title = form.elements.title.value.trim() || (place ? TAMPERE_PLACE_BY_ID[place].name : '');
    if (!title) { form.elements.title.focus(); return alert('제목을 적거나 장소를 골라 주세요.'); }
    const source = finlandSourceOf(planDate); // 날짜를 맞바꿔 둔 날이면 그 일정 쪽에 붙임
    const item = { id: String(Date.now()), time: form.elements.time.value || '미정', title, desc: form.elements.desc.value.trim() };
    if (place) item.place = place;
    finlandPlans[source] = [...(finlandPlans[source] || []), item];
    saveFinlandPlans();
    closePlanForm();
    refreshFinlandDays(allFinlandKeys(), [planDate]);
    const card = document.querySelector(`#finland-weeks details[data-date="${planDate}"]`);
    if (card && !card.open) card.open = true;
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePlanForm(); });
document.addEventListener('syncapplied', (e) => {
    if (!e.detail.includes(FINLAND_PLAN_KEY)) return;
    finlandPlans = loadFinlandPlans();
    refreshFinlandDays(allFinlandKeys());
});

// 13. 체크리스트 로컬 스토리지 통합 연동 (준비 로드맵 & 패킹 리스트)
document.addEventListener('DOMContentLoaded', () => {
    const checkboxes = document.querySelectorAll('.pack-chk');
    
    // 취소선 스타일 토글 함수
    const updateLabelStyle = (chk) => {
        const labelSpan = chk.nextElementSibling;
        if (!labelSpan) return;
        if (chk.checked) {
            labelSpan.classList.add('line-through', 'opacity-50');
        } else {
            labelSpan.classList.remove('line-through', 'opacity-50');
        }
    };

    checkboxes.forEach(chk => {
        const savedState = localStorage.getItem(chk.id);
        
        // 1. 로컬 스토리지에 저장된 기록이 있으면 그 값을 따름
        if (savedState !== null) {
            chk.checked = (savedState === 'true');
        } else if (chk.checked) {
            // 저장된 기록이 없는데 HTML에 기본 checked가 되어 있다면 로컬 스토리지에 초기 저장
            localStorage.setItem(chk.id, 'true');
        }
        
        // 초기 화면 렌더링 시 취소선 적용
        updateLabelStyle(chk);
        
        // 2. 클릭하여 상태 변경 시 로컬 스토리지 업데이트 및 취소선 토글
        chk.addEventListener('change', (e) => {
            localStorage.setItem(e.target.id, e.target.checked);
            localChanged(e.target.id);
            updateLabelStyle(e.target);
        });
    });
    // 다른 기기에서 바꾼 체크를 시트에서 받아 오면 다시 표시
    document.addEventListener('syncapplied', () => {
        checkboxes.forEach(chk => {
            const saved = localStorage.getItem(chk.id);
            if (saved !== null) chk.checked = saved === 'true';
            updateLabelStyle(chk);
        });
    });
});

// 13-1. 요리 탭: 오늘 뭐 먹지? (끼니 → 종류 → 메뉴 목록에서 직접 고르거나 🎲 랜덤 → 확정하면 재료/레시피/보관법 → 다 먹으면 기록)
// 화면 조각은 render.js 11-1, 메뉴는 data/meals.js
// 기록은 기기에 저장하고 시트 '기기기록'에도 백업 (2-2): 'meal:log' = [{ date, time, name, category }], 'meal:current' = 확정한 메뉴 { name, time, checked: [재료 번호] }
// 'meal:pantry' = 내 재료 이름 목록 (🧺 카드에서 직접 등록, 바로 만들 수 있는 메뉴를 목록 앞에 강조)
// 먹은 기록은 탭 아래 달력으로 정리 (render.js의 renderMealCalendar)
document.addEventListener('DOMContentLoaded', () => {
    const tab = document.getElementById('tab-cook');
    if (!tab) return;
    const LOG_KEY = 'meal:log';
    const CURRENT_KEY = 'meal:current';
    const PANTRY_KEY = 'meal:pantry';
    const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; } };
    const save = (key, value) => { try { value ? localStorage.setItem(key, JSON.stringify(value)) : localStorage.removeItem(key); } catch (e) {} localChanged(key); };
    const findMeal = (name) => MEALS.find(meal => meal.name === name);

    // 고른 끼니 (처음엔 지금 시각에 맞는 끼니)
    let time = MEAL_TIMES.find(t => new Date().getHours() < t.hour).key;
    let category = 'all'; // 고른 종류 ('all' = 전체)
    let shown = null;    // 목록에서 고른 메뉴 (아래에 소개 카드)
    let spinning = false; // 🎲 불이 도는 중 (이때는 버튼을 막음)
    let eaten = null;    // 방금 먹은 메뉴 { meal, notice } (기록 완료 문구 + 보관법 표시용)
    const todayKey = () => toDateKey(new Date());
    let calMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1); // 달력에 보이는 달 (1일)
    let selectedDay = todayKey(); // 달력에서 고른 날짜
    let pantry = load(PANTRY_KEY, []); // 내 재료
    let current = load(CURRENT_KEY, null);
    if (current && !findMeal(current.name)) current = null; // 메뉴가 data에서 지워졌으면 확정 취소
    if (current && current.time) time = current.time;
    // 지금 끼니 + 종류에 맞는 후보
    // 재료를 등록했으면 냉장고 재료가 많이 맞는 메뉴부터:
    // 없는 재료가 적은 순 (0개 = 바로 가능) → 같으면 가진 재료 비율이 높은 순 → 같으면 원래 순서
    const candidates = () => {
        const list = MEALS.filter(meal => (category === 'all' || meal.category === category) && mealFitsTime(meal, time));
        if (!pantry.length) return list;
        const status = new Map(list.map(meal => [meal, mealPantryStatus(meal, pantry)]));
        return list.map((meal, i) => ({ meal, i, s: status.get(meal) }))
            .sort((a, b) => a.s.missing.length - b.s.missing.length || b.s.have / b.s.need - a.s.have / a.s.need || a.i - b.i)
            .map(x => x.meal);
    };

    function render() {
        const meal = current && findMeal(current.name);
        // 메뉴를 확정한 동안에는 끼니/종류 버튼을 숨김
        renderFridge();
        renderInto('meal-times', meal ? '' : renderMealTimeTabs(time));
        renderInto('meal-categories', meal ? '' : renderMealCategoryChips(category, time));
        renderInto('meal-stage', meal ? renderMealRecipe(meal, current.checked, current.time, pantry)
            : renderMealList(candidates(), shown, eaten, time, pantry) + (shown ? renderMealPick(shown, pantry) : ''));
        renderInto('meal-log', renderMealCalendar(load(LOG_KEY, []), calMonth, selectedDay, todayKey(), time));
    }

    // 🧊 냉장고 팝업 (내 재료 넣기/빼기, 바로 만들 수 있는 메뉴 바로가기)
    const fridgeModal = document.getElementById('fridge-modal');
    const fridgeBadge = document.getElementById('fridge-badge');
    let suggestAll = false; // '빠르게 넣기' 후보 전체 보기
    const readyMeals = () => pantry.length ? MEALS.filter(meal => mealFitsTime(meal, time) && mealPantryStatus(meal, pantry).ready) : [];
    function renderFridge() {
        const ready = readyMeals();
        // 배지: 넣어 둔 재료 수 (바로 만들 수 있는 메뉴가 있으면 초록, 없으면 회색)
        fridgeBadge.hidden = !pantry.length;
        fridgeBadge.textContent = pantry.length;
        fridgeBadge.classList.toggle('bg-emerald-500', ready.length > 0);
        fridgeBadge.classList.toggle('bg-gray-400', !ready.length);
        fridgeBadge.title = ready.length ? `재료 ${pantry.length}개 · 바로 만들 수 있는 메뉴 ${ready.length}개` : `재료 ${pantry.length}개`;
        if (!fridgeModal.hidden) renderInto('fridge-body', renderMealPantry(pantry, ready, time, suggestAll));
    }
    const savePantry = () => save(PANTRY_KEY, pantry.length ? pantry : null);
    const openFridge = () => {
        fridgeModal.hidden = false;
        renderFridge();
        document.body.style.overflow = 'hidden'; // 뒤 화면 스크롤 막기
    };
    const closeFridge = () => {
        fridgeModal.hidden = true;
        document.body.style.overflow = '';
    };
    document.getElementById('fridge-open').addEventListener('click', openFridge);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !fridgeModal.hidden) closeFridge(); });
    fridgeModal.addEventListener('click', (e) => {
        const remove = e.target.closest('[data-pantry-remove]');
        const mealButton = e.target.closest('[data-pantry-meal]');
        const suggest = e.target.closest('[data-pantry-suggest]');
        if (e.target.closest('[data-fridge-close]')) return closeFridge();
        if (e.target.closest('[data-suggest-more]')) { suggestAll = !suggestAll; return renderFridge(); }
        if (mealButton) {
            // 바로 만들 수 있는 메뉴 → 팝업 닫고 그 메뉴 소개 카드 (확정한 메뉴가 있으면 레시피 화면이라 건너뜀)
            closeFridge();
            if (current) return;
            category = 'all';
            shown = findMeal(mealButton.dataset.pantryMeal);
            eaten = null;
            render();
            return showPick();
        }
        if (suggest) pantry.push(suggest.dataset.pantrySuggest); // 빠르게 넣기 버튼
        else if (remove) pantry.splice(Number(remove.dataset.pantryRemove), 1);
        else if (e.target.closest('[data-pantry-clear]')) { if (!confirm('냉장고 재료를 전부 지울까요?')) return; pantry = []; }
        else return;
        savePantry();
        render();
    });
    // 입력칸에 글자를 치면 '빠르게 넣기' 후보 중 그 글자가 든 것만 보이게 (비우면 처음 상태로)
    fridgeModal.addEventListener('input', (e) => {
        if (e.target.name !== 'ingredient') return;
        const query = normalizeIngredient(e.target.value.split(/[,，、]/).pop());
        let shown = 0;
        fridgeModal.querySelectorAll('[data-pantry-suggest]').forEach(button => {
            const visible = query ? normalizeIngredient(button.dataset.pantrySuggest).includes(query) : (suggestAll || !button.hasAttribute('data-suggest-extra'));
            button.hidden = !visible;
            if (visible) shown++;
        });
        const more = fridgeModal.querySelector('[data-suggest-more]');
        if (more) more.hidden = !!query;
        const empty = fridgeModal.querySelector('[data-suggest-empty]');
        if (empty) empty.hidden = !query || shown > 0;
    });
    // 재료 넣기 (쉼표로 여러 개, 이미 있는 이름은 건너뜀)
    fridgeModal.addEventListener('submit', (e) => {
        const form = e.target.closest('[data-pantry-add]');
        if (!form) return;
        e.preventDefault();
        // 주의: form.elements.item은 폼 기본 함수라 입력칸 이름을 ingredient로 둠
        const names = form.elements.ingredient.value.split(/[,，、]/).map(name => name.trim()).filter(Boolean);
        names.forEach(name => {
            if (!pantry.some(item => normalizeIngredient(item) === normalizeIngredient(name))) pantry.push(name);
        });
        savePantry();
        render();
        const input = fridgeModal.querySelector('[name="ingredient"]');
        if (input) input.focus(); // 이어서 입력
    });

    // 고른 메뉴 소개 카드가 화면에 들어오게
    const showPick = () => {
        const card = document.getElementById('meal-pick');
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };

    // 🎲 랜덤: 불이 메뉴 버튼을 순서대로 돌다가 점점 느려지며(약 3초) 미리 뽑아 둔 메뉴에서 멈춤
    function spin() {
        const pool = candidates();
        if (pool.length < 2) return;
        let target;
        do { target = Math.floor(Math.random() * pool.length); } while (pool[target] === shown); // 방금 그 메뉴는 빼고
        spinning = true;
        shown = null;
        eaten = null;
        render();
        const buttons = [...document.querySelectorAll('[data-meal-choose]')];
        const randomButton = document.querySelector('[data-meal-action="random"]');
        if (randomButton) { randomButton.disabled = true; randomButton.textContent = '🎲 두구두구…'; }
        // 메뉴가 적으면 여러 바퀴 (최소 12칸은 지나가게), 마지막 칸이 target
        const n = buttons.length;
        const steps = Math.max(1, Math.ceil(12 / n)) * n + target + 1;
        // 칸마다 머무는 시간: 뒤로 갈수록 길게, 합계 약 3초
        const weights = Array.from({ length: steps }, (_, i) => 1 + 9 * Math.pow(i / steps, 3));
        const unit = 3000 / weights.reduce((a, b) => a + b, 0);
        let step = 0;
        const tick = () => {
            buttons.forEach(b => b.classList.remove('meal-lit'));
            buttons[step % n].classList.add('meal-lit');
            if (++step < steps) return setTimeout(tick, unit * weights[step]);
            // 멈춘 버튼에 잠깐 불을 켜 둔 뒤 소개 카드
            setTimeout(() => {
                spinning = false;
                shown = pool[target];
                render();
                showPick();
            }, 450);
        };
        tick();
    }

    tab.addEventListener('click', (e) => {
        if (spinning) return;
        let toTop = false; // 다 그린 뒤 맨 위로 올릴지
        const timeButton = e.target.closest('[data-meal-time]');
        const categoryButton = e.target.closest('[data-meal-category]');
        const actionButton = e.target.closest('[data-meal-action]');
        const chooseButton = e.target.closest('[data-meal-choose]');
        const deleteButton = e.target.closest('[data-meal-delete]');
        const monthButton = e.target.closest('[data-meal-month]');
        const dayButton = e.target.closest('[data-meal-day]');

        if (monthButton) {
            calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + Number(monthButton.dataset.mealMonth), 1);
            selectedDay = null;
        } else if (dayButton) {
            selectedDay = dayButton.dataset.mealDay;
        } else if (timeButton) {
            // 끼니를 바꾸면 그 끼니에 메뉴가 없는 종류는 전체로
            time = timeButton.dataset.mealTime;
            if (!candidates().length) category = 'all';
            shown = null;
            eaten = null;
        } else if (categoryButton) {
            category = categoryButton.dataset.mealCategory;
            shown = null;
            eaten = null;
        } else if (chooseButton) {
            // 목록에서 직접 고르기
            shown = candidates()[Number(chooseButton.dataset.mealChoose)] || null;
            eaten = null;
            render();
            return showPick();
        } else if (actionButton) {
            const action = actionButton.dataset.mealAction;
            eaten = null;
            if (action === 'random') return spin();
            // 확정(레시피 열기) / 다시 고르기 / 다 먹었어요: 화면이 통째로 바뀌므로 맨 위부터 보이게
            if (['confirm', 'reset', 'eaten'].includes(action)) toTop = true;
            if (action === 'close') shown = null;
            if (action === 'confirm' && shown) {
                current = { name: shown.name, time, checked: [] };
                save(CURRENT_KEY, current);
                shown = null;
            }
            if (action === 'reset') {
                // 다시 고르기: 확정을 풀고 종류 선택(대기 카드)으로
                current = null;
                save(CURRENT_KEY, null);
                shown = null;
            }
            if (action === 'eaten' && current) {
                const meal = findMeal(current.name);
                const today = todayKey();
                save(LOG_KEY, [...load(LOG_KEY, []), { date: today, time: current.time || time, name: meal.name, category: meal.category }]);
                // 달력을 오늘로 이동
                calMonth = new Date(parseDate(today).getFullYear(), parseDate(today).getMonth(), 1);
                selectedDay = today;
                const timeName = findMealTime(current.time || time).name;
                eaten = { meal, notice: `${formatShortDate(parseDate(today))} ${timeName} 기록 완료! 잘 먹었어요 😋` };
                current = null;
                shown = null;
                save(CURRENT_KEY, null);
            }
        } else if (deleteButton) {
            const log = load(LOG_KEY, []);
            const entry = log[Number(deleteButton.dataset.mealDelete)];
            if (!entry || !confirm(`${formatShortDate(parseDate(entry.date))} ${entry.name} 기록을 지울까요?`)) return;
            log.splice(Number(deleteButton.dataset.mealDelete), 1);
            save(LOG_KEY, log);
        } else {
            return;
        }
        render();
        if (toTop) window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // 달력에서 고른 날짜에 외식/즉석식품 등을 직접 추가
    tab.addEventListener('submit', (e) => {
        const form = e.target.closest('[data-meal-add]');
        if (!form || !selectedDay) return;
        e.preventDefault();
        const name = form.elements.name.value.trim();
        if (!name) return;
        save(LOG_KEY, [...load(LOG_KEY, []), { date: selectedDay, time: form.elements.time.value, name, category: form.elements.type.value }]);
        render();
    });

    // 재료 체크 저장 (취소선은 render.js의 peer 클래스가 처리하므로 다시 그리지 않음)
    tab.addEventListener('change', (e) => {
        const box = e.target.closest('[data-meal-ingredient]');
        if (!box || !current) return;
        const index = Number(box.dataset.mealIngredient);
        current.checked = box.checked ? [...current.checked, index] : current.checked.filter(i => i !== index);
        save(CURRENT_KEY, current);
    });

    // 다른 기기에서 바꾼 기록을 시트에서 받아 오면 다시 읽어서 그림
    document.addEventListener('syncapplied', (e) => {
        if (!e.detail.some(key => key.startsWith('meal:'))) return;
        pantry = load(PANTRY_KEY, []);
        current = load(CURRENT_KEY, null);
        if (current && !findMeal(current.name)) current = null;
        if (!spinning) render();
    });
    // 날짜가 바뀌면 달력도 오늘로 (다른 날을 골라 보고 있었으면 그대로 둠)
    document.addEventListener('daychanged', (e) => {
        if (selectedDay === e.detail.from) {
            selectedDay = e.detail.to;
            calMonth = new Date(parseDate(selectedDay).getFullYear(), parseDate(selectedDay).getMonth(), 1);
        }
        if (!spinning) render();
    });
    render();
});

// 12-4. 지금 할 일정 표시: 오늘 일정(여행·일상·코펜하겐)에서 지금 시각에 해당하는 줄을 강조
// 시각은 휴대폰 시계 기준 (현지 시각으로 자동으로 바뀜) / 주소 끝에 ?today=2027-01-16&time=14:30 을 붙이면 그때 모습을 미리 볼 수 있음
const LAST_ITEM_MINUTES = 180; // 그날 마지막 일정은 시작하고 3시간까지만 '지금'
const previewTime = todayPreview && /^\d{2}:\d{2}$/.test(new URLSearchParams(location.search).get('time') || '') ? new URLSearchParams(location.search).get('time') : null;
const toMinutes = (time) => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };

// 일정 시각 목록 → { index, label } (표시할 게 없으면 null)
function findNowItem(times, now) {
    let previous = 0;
    const starts = times.map(time => {
        if (/^\d{1,2}:\d{2}$/.test(time)) return previous = toMinutes(time);
        if (time === '종일') return 0;
        return time === '이후' ? previous + 120 : null; // '이후'는 앞 일정 2시간 뒤로 침, '미정'은 건너뜀
    });
    const index = starts.findLastIndex(start => start !== null && start <= now);
    if (index === -1) {
        const next = starts.findIndex(start => start !== null);
        return next === -1 ? null : { index: next, label: '다음' };
    }
    const isLast = !starts.slice(index + 1).some(start => start !== null);
    if (isLast && times[index] !== '종일' && now - starts[index] >= LAST_ITEM_MINUTES) return null;
    return { index, label: '지금' };
}

function highlightNow() {
    document.querySelectorAll('.now-item').forEach(el => el.classList.remove('now-item'));
    document.querySelectorAll('[data-now-badge]').forEach(el => el.remove());
    const date = new Date();
    const now = previewTime ? toMinutes(previewTime) : date.getHours() * 60 + date.getMinutes();
    document.querySelectorAll(`[data-timeline-date="${todayPreview || toDateKey(date)}"]`).forEach(box => {
        const items = [...box.querySelectorAll(':scope > [data-timeline-time]')];
        const found = findNowItem(items.map(el => el.dataset.timelineTime), now);
        if (!found) return;
        const item = items[found.index];
        const isNow = found.label === '지금';
        if (isNow) item.classList.add('now-item');
        item.querySelector('h5').insertAdjacentHTML('beforebegin',
            `<span data-now-badge class="flex-shrink-0 text-[10px] font-bold ${isNow ? 'bg-yellow-400 text-yellow-950' : 'bg-gray-400 dark:bg-gray-600 text-white'} px-1.5 py-0.5 rounded">${found.label}</span>`);
    });
}

// 여행 탭은 오늘 Day가 먼저 열려 있게
function openTodayDayTab() {
    const box = document.querySelector(`[data-day-panel] > [data-timeline-date="${todayPreview || toDateKey(new Date())}"]`);
    if (!box) return;
    const panel = box.closest('[data-day-panel]');
    selectDayTab(panel.closest('[data-day-tabs]').querySelector(`[data-day-tab="${panel.dataset.dayPanel}"]`));
}
openTodayDayTab();
highlightNow();
setInterval(highlightNow, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') highlightNow(); });
document.addEventListener('daychanged', () => { openTodayDayTab(); highlightNow(); });

// 14. 온라인/오프라인 상태 표시 (연결이 돌아오면 실시간 정보를 다시 불러옴)
function updateOnlineStatus() {
    const badge = document.getElementById('offline-badge');
    if (badge) badge.hidden = navigator.onLine;
}
window.addEventListener('offline', updateOnlineStatus);
window.addEventListener('online', () => {
    updateOnlineStatus();
    fetchWeather();
    fetchKp();
    fetchExchangeRateAndCalculate();
    if (window.refreshExpenses) window.refreshExpenses();
});
updateOnlineStatus();

// 14-1. 오래된 실시간 정보 자동 새로고침: 받은 지 minutes분이 지났으면 다시 받아 옴
// 앱으로 돌아왔을 때 + 켜 둔 동안 1분마다 확인 (화면이 꺼져 있거나 오프라인이면 쉬고, 실패하면 다음 확인 때 다시 시도)
// onlyOnReturn: 켜 둔 동안에는 건너뛰고 앱으로 돌아왔을 때만 (가계부는 보는 중에 목록이 바뀌지 않게)
const LIVE_DATA = [
    { key: 'weather', minutes: 15, load: fetchWeather }, // Open-Meteo가 15분마다 갱신
    { key: 'kp', minutes: 60, load: fetchKp },
    { key: 'exchange', minutes: 60, load: fetchExchangeRateAndCalculate }, // 하루 한 번 갱신
    { key: 'expenses', minutes: 5, load: () => window.refreshExpenses && window.refreshExpenses(), onlyOnReturn: true }
];
function refreshStaleData(returned) {
    if (document.visibilityState !== 'visible' || !navigator.onLine) return;
    LIVE_DATA.forEach(({ key, minutes, load, onlyOnReturn }) => {
        const saved = loadSnapshot(key);
        if (onlyOnReturn && (!returned || !saved)) return;
        if (!saved || Date.now() - saved.savedAt >= minutes * 60000) load();
    });
}
document.addEventListener('visibilitychange', () => {
    updateLocalTime(); // 화면이 꺼진 동안 멈춰 있던 시계도 바로 맞춤
    refreshStaleData(true);
});
setInterval(() => refreshStaleData(false), 60000);

// 14-2. 앱을 켜 둔 채 날짜가 바뀌면 '오늘' 표시를 새 날짜로 (앱으로 돌아왔을 때 + 1분마다 확인)
// 가계부 날짜 칸과 식사 달력은 각자 'daychanged'를 받아서 바꿈
let shownDay = toDateKey(new Date());
function checkDayChange() {
    const to = toDateKey(new Date());
    if (document.visibilityState !== 'visible' || to === shownDay) return;
    const from = shownDay;
    shownDay = to;
    renderTampereLife();
    refreshFinlandDays(allFinlandKeys());
    const card = document.querySelector(`#finland-weeks details[data-date="${to}"]`);
    if (card) { // 오늘 카드가 있는 주차로 옮기고 펼침 (앱을 새로 열었을 때와 같게)
        const panel = card.closest('.week-panel');
        if (panel.hidden) document.querySelector(`.week-tab[data-week="${panel.dataset.week}"]`).click();
        card.open = true;
    }
    fetchExchangeRateAndCalculate(); // 환율 배너의 여행지 통화도 날짜에 따라 바뀜
    document.dispatchEvent(new CustomEvent('daychanged', { detail: { from, to } }));
}
document.addEventListener('visibilitychange', checkDayChange);
setInterval(checkDayChange, 60000);

// 15. 서비스 워커 등록 (오프라인에서도 화면이 열리도록, sw.js 참고 / file://로 열면 동작하지 않음)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(error => console.warn('서비스 워커 등록 실패:', error));
    // 앱이 켜져 있을 때 아침 알림을 누르면 오늘 일정 팝업
    navigator.serviceWorker.addEventListener('message', (e) => {
        if (e.data === 'show-today' && !document.querySelector('[id$="-modal"]:not([hidden]):not(#today-modal)')) {
            openTodayPopup(todayPreview || toDateKey(new Date()));
        }
    });
}

// 16. 아침 알림 켜기/끄기 (☁️ 말풍선 안의 버튼)
// 이 기기의 알림 주소를 'push:기기번호'로 저장 → 다른 기록처럼 시트에 올라가고, 매일 아침 GitHub Actions(scripts/daily-push.js)가 읽어서 보냄
// 아이폰은 홈 화면에 추가한 앱에서만 됨 (iOS 16.4 이상), 허용 창은 버튼을 눌렀을 때만 띄울 수 있음
const PUSH_PUBLIC_KEY = 'BMP39oHXgZfq6hee0yUhHP48aAbN9AvkBamossKhbUHba2jRnmnMxvYYd5JHw9L4wvn1-CgFE9Jej2X409iCwcc'; // 짝이 되는 비밀 키는 GitHub Secrets의 VAPID_PRIVATE_KEY
const pushButton = document.getElementById('push-toggle');
const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && location.protocol.startsWith('http');
let pushBusy = false;
let pushError = '';

// 기기번호: 알림을 처음 켤 때 만듦 (이 기기에만 저장)
function pushKey(create) {
    let id = localStorage.getItem('pushDevice');
    if (!id && create) { id = Date.now().toString(36); localStorage.setItem('pushDevice', id); }
    return id ? `push:${id}` : null;
}
const pushIsOn = () => pushSupported && Notification.permission === 'granted' && !!pushKey() && !!localStorage.getItem(pushKey());

function updatePushStatus() {
    const on = pushIsOn();
    let hasPassword = false;
    try { hasPassword = !!localStorage.getItem('expenseKey'); } catch (e) {}
    const blocked = pushSupported && Notification.permission === 'denied';
    const [title, detail] =
        !pushSupported ? ['🔕 아침 알림', '이 화면에서는 알림을 켤 수 없어요. 아이폰은 홈 화면에 추가한 앱에서 켜 주세요. (iOS 16.4 이상)']
        : blocked ? ['🔕 아침 알림 차단됨', '휴대폰 설정 → 알림에서 이 앱의 알림을 허용해 주세요.']
        : on ? ['🔔 아침 알림 켜짐', '여행 중 매일 아침 8시쯤 오늘이 어떤 날인지 알려드려요.']
        : !hasPassword ? ['🔕 아침 알림', '가계부 탭에서 비밀번호를 먼저 넣어 주세요.']
        : ['🔕 아침 알림 꺼짐', '켜면 여행 중 매일 아침 8시쯤 오늘이 어떤 날인지 알려드려요.'];
    document.getElementById('push-status').textContent = title;
    document.getElementById('push-detail').textContent = pushError || detail;
    pushButton.hidden = !pushSupported || blocked || (!hasPassword && !on);
    pushButton.disabled = pushBusy;
    pushButton.textContent = pushBusy ? '처리 중…' : on ? '알림 끄기' : '아침 알림 켜기';
}

// 알림 주소를 받아서 저장 (이미 저장한 것과 같으면 그대로)
async function savePushSubscription() {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription()
        || await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: Uint8Array.from(atob(PUSH_PUBLIC_KEY.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
        });
    const key = pushKey(true);
    const value = JSON.stringify(subscription);
    if (localStorage.getItem(key) === value) return;
    localStorage.setItem(key, value);
    localChanged(key);
}

pushButton.addEventListener('click', async () => {
    if (pushBusy) return;
    pushBusy = true;
    pushError = '';
    try {
        if (pushIsOn()) {
            const key = pushKey();
            localStorage.removeItem(key); // 시트에서도 지워짐 → 더는 안 보냄
            localChanged(key);
            updatePushStatus();
            const subscription = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
            if (subscription) await subscription.unsubscribe();
        } else if (await Notification.requestPermission() === 'granted') {
            updatePushStatus();
            await savePushSubscription();
        }
    } catch (error) {
        console.warn('알림 설정 실패:', error);
        pushError = '알림을 설정하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.';
    } finally {
        pushBusy = false;
        updatePushStatus();
    }
});
syncButton.addEventListener('click', updatePushStatus); // 말풍선을 열 때마다 최신 상태로
updatePushStatus();
// 휴대폰이 알림 주소를 바꾸는 일이 있어서, 켜 둔 기기는 앱을 열 때마다 확인
if (pushIsOn()) savePushSubscription().catch(error => console.warn('알림 주소 확인 실패:', error));
