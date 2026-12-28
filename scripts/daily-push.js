// scripts/daily-push.js - 매일 아침 '오늘은 무슨 날' 알림 (GitHub Actions에서 실행, .github/workflows/daily-push.yml)
// 1. 아침 8시까지 기다림  2. 구글 시트에서 추가/교체한 일정과 알림 주소를 읽음
// 3. 앱의 오늘 팝업과 같은 코드(render.js getTodayPlan)로 내용을 만들어 보냄
// ⚠️ 저장소가 공개라 실행 기록도 누구나 볼 수 있음 → 비밀번호, 알림 주소, 일정 내용은 출력하지 않기
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const SEND_HOUR = 8;        // 보내는 시각 (현지 아침 8시)
const ITEMS_FROM = '07:00'; // 이보다 이른 일정은 이미 지난 것이라 알림에서 뺌
const MAX_ITEMS = 4;
const SITE = 'https://parma994.github.io/Winter_Travel/';
const { SHEET_KEY, VAPID_PRIVATE_KEY, TEST_DATE } = process.env;

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// 출국날(12/31)까지는 한국 시각, 그 뒤로는 핀란드 시각
const zoneAt = (now) => now < new Date('2026-12-31T15:00:00Z') ? 'Asia/Seoul' : 'Europe/Helsinki';
function localParts(now) {
    const [date, time] = now.toLocaleString('sv-SE', { timeZone: zoneAt(now) }).split(' ');
    const [h, m, s] = time.split(':').map(Number);
    return { date, seconds: h * 3600 + m * 60 + s };
}

// 사이트의 data/*.js와 render.js를 화면 없이 실행해서 그날 정보를 얻음 (state: 시트의 기기 기록)
function getPlan(dateKey, state) {
    const context = vm.createContext({
        console,
        document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
        localStorage: { getItem: (key) => (state[key] && state[key].value) || null, setItem() {}, removeItem() {} }
    });
    context.window = context;
    const files = [...read('index.html').matchAll(/<script src="((?:data\/[^"]+|render)\.js)"/g)].map(m => m[1]);
    files.forEach(file => vm.runInContext(read(file), context, { filename: file }));
    return JSON.parse(vm.runInContext(`JSON.stringify(getTodayPlan(${JSON.stringify(dateKey)}))`, context));
}

function buildMessage(plan) {
    const [, month, day] = plan.dateKey.split('-').map(Number);
    const weekday = '일월화수목금토'[new Date(`${plan.dateKey}T00:00:00Z`).getUTCDay()];
    const isTime = (time) => /^\d{1,2}:\d{2}$/.test(time);
    const order = (time) => isTime(time) ? time.padStart(5, '0') : '99:99'; // '이후', '미정'은 맨 뒤
    const items = plan.entries.flatMap(entry => entry.items)
        .filter(item => order(item.time) >= ITEMS_FROM)
        .sort((a, b) => order(a.time).localeCompare(order(b.time)));
    const lines = [
        plan.special ? `${plan.special.icon} 오늘은 ${plan.special.label}!` : '',
        plan.entries[0].headline,
        ...items.slice(0, MAX_ITEMS).map(item => `${item.time} ${item.title}`),
        items.length > MAX_ITEMS ? `외 ${items.length - MAX_ITEMS}개` : ''
    ];
    return {
        title: `오늘은 ${month}월 ${day}일 (${weekday}) ${plan.entries[0].icon}`,
        body: lines.filter(Boolean).join('\n')
    };
}

// 시트의 기기 기록 읽기 (잠깐 실패할 수 있어서 3번까지)
async function readState() {
    const url = read('app.js').match(/SHEET_SCRIPT_URL = "([^"]+)"/)[1];
    for (let attempt = 1; ; attempt++) {
        let data = null;
        try {
            data = await (await fetch(`${url}?action=state&key=${encodeURIComponent(SHEET_KEY)}`, { signal: AbortSignal.timeout(60000) })).json();
        } catch (error) { /* 아래에서 다시 시도 */ }
        if (data && data.status === 'success') return data.state;
        if (data && data.message === 'unauthorized') throw new Error('시트 비밀번호가 맞지 않음 → SHEET_KEY 확인');
        if (attempt === 3) throw new Error('구글 시트를 읽지 못함');
        await sleep(20000);
    }
}

async function main() {
    if (!SHEET_KEY || !VAPID_PRIVATE_KEY) throw new Error('저장소 Secrets에 SHEET_KEY와 VAPID_PRIVATE_KEY를 넣어 주세요');

    // 비밀 키가 사이트에 적힌 공개 키와 짝인지 확인 (다르면 알림이 거절됨)
    const ecdh = crypto.createECDH('prime256v1');
    ecdh.setPrivateKey(Buffer.from(VAPID_PRIVATE_KEY.trim(), 'base64url'));
    const publicKey = ecdh.getPublicKey('base64url');
    if (!read('app.js').includes(publicKey)) throw new Error('VAPID_PRIVATE_KEY가 app.js의 PUSH_PUBLIC_KEY와 짝이 아님');

    if (!TEST_DATE) {
        const wait = SEND_HOUR * 3600 - localParts(new Date()).seconds;
        if (wait > 0 && wait < 2 * 3600) { console.log(`${Math.round(wait / 60)}분 기다렸다가 보냄`); await sleep(wait * 1000); }
    }

    const dateKey = TEST_DATE || localParts(new Date()).date;
    const state = await readState(); // 기다린 뒤에 읽어서 방금 추가한 일정까지 반영
    const plan = getPlan(dateKey, state);
    if (!plan) return console.log('여행 기간이 아니라서 보내지 않음');
    const message = buildMessage(plan);
    const payload = JSON.stringify(message);

    const targets = Object.entries(state)
        .filter(([key, item]) => key.startsWith('push:') && item.value)
        .map(([, item]) => JSON.parse(item.value));
    if (!targets.length) throw new Error('알림을 켠 기기가 없음 → 앱에서 "아침 알림 켜기"를 눌러 주세요');

    const webpush = require('web-push');
    webpush.setVapidDetails(SITE, publicKey, VAPID_PRIVATE_KEY.trim());
    let sent = 0;
    for (const target of targets) {
        try {
            // TTL: 비행기 모드 등으로 못 받으면 12시간 안에 연결될 때 도착
            await webpush.sendNotification(target, payload, { TTL: 12 * 3600, urgency: 'high', timeout: 30000 });
            sent++;
        } catch (error) {
            console.log(`기기 1대에 보내지 못함 (${error.statusCode || '연결 실패'})${[404, 410].includes(error.statusCode) ? ' - 앱을 지웠거나 알림을 끈 기기' : ''}`);
        }
    }
    console.log(`알림을 켠 기기 ${targets.length}대 중 ${sent}대에 보냄`);
    if (!sent) throw new Error('알림을 받은 기기가 없음');
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exit(1); });
module.exports = { getPlan, buildMessage };
