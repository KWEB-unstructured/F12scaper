// 코어 로직 자체 점검: npm run selftest
// 해시(Node), 진행 저장(손상 데이터 복구), 4·7단계 조각이 answerHash 와 맞는지 확인한다.
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { hashAnswer, normalize } from '../src/core/hash.js';

let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL ${name}\n     ${err.message}`);
  }
}

// ── localStorage / document 가짜 (state.js 가 쓰는 만큼만)
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
};
globalThis.document = { cookie: '' };
const KEY = 'f12escape:progress';
const state = await import('../src/core/state.js');

await test('normalize: 공백 제거 + 소문자', () => {
  assert.equal(normalize('  TeSt4 \n'), 'test4');
});

await test('해시: 브라우저(Web Crypto)와 같은 규칙, 공백·대소문자 무시', async () => {
  assert.equal(await hashAnswer(' TEST4 '), await hashAnswer('test4'));
  assert.match(await hashAnswer('test4'), /^[0-9a-f]{64}$/);
});

await test('진행 저장: 저장 → 읽기 왕복, 버전 필드', () => {
  const p = state.createProgress({ sessionId: 's1', nickname: 'n', startedAt: '2026-01-01T00:00:00Z' });
  assert.equal(p.version, state.SAVE_VERSION);
  assert.deepEqual(state.loadProgress(), JSON.parse(store.get(KEY)));
});

for (const [label, raw] of [
  ['깨진 JSON', '{not json'],
  ['버전 없는 옛 형식', JSON.stringify({ sessionId: 's', nickname: 'n', startedAt: 'x', stage: 3 })],
  ['엉뚱한 타입', JSON.stringify({ version: 1, sessionId: 5, stage: 'a' })],
  ['배열', '[]'],
  ['null', 'null'],
]) {
  await test(`손상된 저장, 사본도 없음 → 초기화 (${label})`, () => {
    state.resetProgress();
    store.set(KEY, raw);
    assert.equal(state.loadProgress(), null);
    assert.equal(store.has(KEY), false);
  });
  await test(`손상된 저장, 사본 있음 → 되살림 (${label})`, () => {
    const p = state.createProgress({ sessionId: 's9', nickname: 'n', startedAt: 'x' });
    store.set(KEY, raw);
    assert.equal(state.loadProgress().sessionId, p.sessionId);
    assert.equal(JSON.parse(store.get(KEY)).sessionId, p.sessionId);
  });
}

await test('저장을 지워도 되살아나지만, resetProgress 뒤에는 안 되살아남', () => {
  state.createProgress({ sessionId: 's', nickname: 'n', startedAt: 'x' });
  store.clear();
  assert.equal(state.loadProgress().sessionId, 's');
  state.resetProgress();
  assert.equal(state.loadProgress(), null);
});

await test('서버용 정답 해시 = 단계 파일의 answerHash', async () => {
  const { ANSWER_HASHES } = await import('../api/_lib/answer-hashes.js');
  const { STAGES } = await import('../src/stages/index.js');
  assert.deepEqual(Object.values(ANSWER_HASHES), STAGES.slice(0, 7).map((s) => s.answerHash));
});

await test('닉네임: 욕설·사칭·안 보이는 글자는 막고, 평범한 이름은 통과', async () => {
  const { cleanNickname, isAllowedNickname } = await import('../api/_lib/profanity.js');
  const ok = (name) => isAllowedNickname(cleanNickname(name));
  const good = ['허두', '김민서', '아아', '익명', '시바견', '새끼고양이', '졸라맨', 'badminton', 'admin이될래', '홍 길동', 'ㅋㅋㅋ', '❤️', '★', '^^', '1', 'José', 'สวัสดีชั้น', '한글'.normalize('NFD'), '개발자', '<img src=x>'];
  const bad = ['', '   ', '\u3164', '\u2800', '\uFE0F', '\u0301', 'a\u200Bb', 'a\u3164', 'a' + '\u0316\u0317\u0318\u0319', '\u202Eabc', '\u1109\u1107', '\uFFA1',
    '운영자', '운 영 자', 'GM관리자', 'Admin', 'admin1', 'ａｄｍｉｎ', 'ㅅㅂ', '씌발', '시a발', '시1발', 'f.u.c.k', 'ｆｕｃｋ', 'f시u시c시k', '가'.repeat(17)];
  for (const name of good) assert.equal(ok(name), true, `막힘: ${name}`);
  for (const name of bad) assert.equal(ok(name), false, `통과됨: ${JSON.stringify(name)}`);
});

await test('진행 확인: 조각이 이어서 맞는 데까지만 풀었다고 본다 (stage 숫자는 안 믿는다)', async () => {
  const { readClaim, stageOf } = await import('../api/_lib/progress.js');
  const claim = await readClaim({ startedAt: '2026-01-01T00:00:00Z', stage: 8, fragments: { 1: '틀린 조각' } });
  assert.equal(stageOf(claim), 1);
  assert.deepEqual(claim.p_valid, []);
});

await test('서버 코드(api/)가 화면 코드(src/stages·screens·ui)를 불러오지 않음', () => {
  const dir = new URL('../api/', import.meta.url);
  for (const f of readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js'))) {
    const code = readFileSync(new URL(String(f).replaceAll('\\', '/'), dir), 'utf8');
    assert.equal(/from '[^']*src\/(stages|screens|ui)\//.test(code), false, f);
  }
});

await test('도움말: 단계마다 개수가 감점표와 같고, 문구가 브라우저로 가는 코드(src·public)에 없음', async () => {
  const { HINTS } = await import('../api/_lib/hints.js');
  const { HINTS_PER_STAGE } = await import('../src/core/rules.js');
  const { STAGES } = await import('../src/stages/index.js');
  assert.deepEqual(Object.keys(HINTS).map(Number), STAGES.map((s) => s.id));
  const root = new URL('../', import.meta.url);
  const client = ['src', 'public'].flatMap((dir) =>
    readdirSync(new URL(`${dir}/`, root), { recursive: true })
      .filter((f) => /\.(js|css|html)$/.test(f))
      .map((f) => readFileSync(new URL(`${dir}/${String(f).replaceAll('\\', '/')}`, root), 'utf8')),
  ).join('\n');
  for (const [id, list] of Object.entries(HINTS)) {
    assert.equal(list.length, HINTS_PER_STAGE, `${id}단계`);
    for (const text of list) assert.equal(client.includes(text.slice(0, 24)), false, `${id}단계 도움말이 클라이언트에 있음`);
  }
});

await test('resetProgress: 저장과 role 쿠키 삭제', () => {
  state.createProgress({ sessionId: 's', nickname: 'n', startedAt: 'x' });
  state.resetProgress();
  assert.equal(store.has(KEY), false);
  assert.match(document.cookie, /role=; max-age=0/);
});

await test('getVerifyPayload: contracts.md 의 /system/terminate 요청 형식 (정답 필드는 key)', () => {
  const p = state.createProgress({ sessionId: 'sid', nickname: 'n', startedAt: 'x' });
  p.hints = { 1: 2 };
  p.stageTimes = { 1: 5000 };
  p.stage = 8;
  const body = state.getVerifyPayload(p, 'abc');
  assert.deepEqual(Object.keys(body).sort(), ['hints', 'key', 'sessionId', 'stageTimes']);
  assert.equal(body.key, 'abc');
  assert.deepEqual(body.hints, { 1: 2 });
  assert.equal(body.stageTimes[1], 5000);
  assert.ok(body.stageTimes[8] >= 0);
});

await test('answer.js: 5회째에 hint-suggest, 힌트를 썼으면 안 냄', async () => {
  const { recordWrong, bus } = await import('../src/core/answer.js');
  const seen = [];
  bus.addEventListener('hint-suggest', (e) => seen.push(e.detail.count));
  const p = state.createProgress({ sessionId: 's', nickname: 'n', startedAt: 'x' });
  for (let i = 0; i < 6; i++) recordWrong(p);
  assert.deepEqual(seen, [5]);
  p.stage = 2;
  p.hints[2] = 1;
  for (let i = 0; i < 6; i++) recordWrong(p);
  assert.deepEqual(seen, [5]);
});

// ── 4·7단계 조각이 answerHash 와 맞는지
await test('4단계: 인코딩된 조각 → answerHash 일치', async () => {
  const stage4 = (await import('../src/stages/stage4.js')).default;
  const host = { innerHTML: '', querySelector: () => ({ set textContent(v) { host.code = v; } }) };
  globalThis.document = { cookie: 'role=admin' };
  stage4.mount(host, { say() {}, taunt() {}, playScene: async () => {} }); // playScene: 반전 장면은 바로 끝난 것으로
  assert.equal(await hashAnswer(host.code), stage4.answerHash);
});

await test('7단계: 진짜 조각 → answerHash 일치, 화면에는 매번 다른 가짜', async () => {
  const stage7 = (await import('../src/stages/stage7.js')).default;
  const shown = [];
  const box = { style: {}, set textContent(v) { shown.push(v); } };
  const win = {};
  // assembleParts 가 만드는 진짜 값을 가로채려고 String.fromCharCode 를 감싼다
  const built = [];
  const sandboxString = { fromCharCode: (c) => { built.push(c); return String.fromCharCode(c); } };
  const flashSrc = readFileSync(new URL('../public/stages/stage7-flash.js', import.meta.url), 'utf8');
  const codeCount = JSON.parse(/const CODES = (\[[^\]]*\])/.exec(flashSrc)[1]).length;
  runInNewContext(flashSrc, { window: win, setTimeout, clearTimeout, String: sandboxString });
  win.stage7Flash.start(box);
  await new Promise((r) => setTimeout(r, 1800));
  win.stage7Flash.stop();
  const real = String.fromCharCode(...built.slice(0, codeCount));
  assert.equal(await hashAnswer(real), stage7.answerHash);
  const decoys = shown.filter((v) => /^[a-z0-9]+$/.test(v));
  assert.ok(decoys.length, '조각이 한 번도 표시되지 않음');
  for (const d of decoys) {
    assert.equal(d.length, real.length);
    assert.notEqual(d, real, '화면에 진짜 값이 그대로 표시됨');
  }
});

await test('7단계: 소스에 조각 원문이 문자열로 없음', async () => {
  const src = readFileSync(new URL('../public/stages/stage7-flash.js', import.meta.url), 'utf8');
  // 원문을 테스트에 적지 않으려고, 파일의 CODES 를 풀어서 그 값이 문자열로 들어 있지 않은지 본다
  const codes = JSON.parse(/const CODES = (\[[^\]]*\])/.exec(src)[1]);
  const real = String.fromCharCode(...codes.map((c, i) => c ^ ((i * 7 + 13) & 63)));
  assert.equal(new RegExp(`['"\`]${real}['"\`]`, 'i').test(src), false);
});

if (failed) {
  console.log(`\n${failed}개 실패`);
  process.exit(1);
}
console.log('\n모두 통과');
