# 팀 계약 (1주차에 확정, 바꿀 때는 셋이 합의)

이 두 가지만 고정되면 세 명이 동시에 작업할 수 있다.
- 단계 모듈 형식: 형씨 확정
- API 요청·응답 형식: 김씨 확정

## 1. 단계 모듈 형식

`src/stages/stageN.js` 는 아래 객체를 default export 한다. 타입 정의는 [src/stages/types.js](../src/stages/types.js).

```js
/** @type {import('./types.js').Stage} */
export default {
  id: 1,
  title: '다음에 올 사람에게',
  tool: 'Elements — HTML 주석',          // 클리어 카드 제목
  toolUsage: '실무에서는 ...',             // 클리어 카드 설명 한 줄
  guide: ['...', { speaker: 'developer', text: '...' }], // 단계 시작 대사. 문자열이면 주인공 독백
  answerHash: '<npm run hash -- "정답">',  // 8단계는 null
  input: true,                             // false 면 입력창 숨김 (3단계)
  verify: 'local',                         // 'terminate' 면 입력창 없이 콘솔 fetch('/system/terminate') (8단계)
  taunts: ['오답일 때 크롤러 경고'],        // 선택
  mount(el, ctx) {
    el.innerHTML = `...퍼즐 마크업...`;
    return () => { /* 정리: 전역 함수 삭제, 타이머 해제, title 원복 */ };
  },
};
```

힌트 문구는 단계 파일에 두지 않는다. 브라우저로 내려가면 F12 로 읽힌다. [api/_lib/hints.js](../api/_lib/hints.js) 에 단계마다 3개씩 두고 `/api/hint` 가 하나씩 내준다 (문구는 형씨).

`ctx` (StageContext)
| 이름 | 설명 |
|---|---|
| `ctx.complete(fragment)` | 입력창 없이 통과시킬 때 (3단계의 `unlock`) |
| `ctx.verify(input)` | `Promise<boolean>`. input 이 이 단계 answerHash 와 맞는지 |
| `ctx.say(line)` | 대사 한 줄. 블로그 위에 짧은 자막으로 떴다 사라지고 기록(옆줄 "최근 메모"·기록 창)에 남는다. 문자열이면 주인공 독백, `{ speaker, text }` 면 그 화자 |
| `ctx.taunt(text)` | 크롤러 경고. 댓글란에 크롤러 댓글로 달리고 화면 가장자리가 붉게 번쩍인다 |
| `ctx.fragments` | 지금까지 얻은 조각 `{1: 'xxx', ...}` (읽기 전용) |
| `ctx.playScene(id)` | `Promise<void>`. 이야기 장면(2-2절)을 화면 전체에 덮어 튼다. 이미 본 장면이면 바로 풀린다 (4단계 반전 `'reveal'`) |

규칙
- 입력창으로 맞히면 입력값(normalize 후)이 그 단계의 **조각**이 된다. `ctx.complete(fragment)` 로 통과하면 넘긴 값이 조각.
- 정답 비교는 `normalize` = 앞뒤 공백 제거 + 소문자. 해시 = `SHA-256("f12escape:" + normalize(정답))`.
- 단계 화면은 단계마다 새로 그려진다. 단계가 바뀌면 mount 가 돌려준 정리 함수가 불린다.
- **화자 이름을 대사 문자열에 적지 않는다** (`'개발자: ...'` ✗). 화자는 `speaker` 키로 고르고, 이름·진행 라벨은 [src/content/characters.js](../src/content/characters.js) 에서만 바꾼다.
  - 화자 키 (2026-11-24 결정 2): `narration`(주인공 독백·내레이션, 기본값 — 시작 대사·힌트) · `developer`(개발자 메시지, 퍼즐·장면 안에서만) · `crawler`(크롤러, 오답 경고)
  - 4단계 반전 장면을 보기 전에는 정체를 숨긴 이름을 보여 준다: 개발자 "???", 크롤러 "알 수 없는 프로세스"
- 오답 경고는 화면이 `"비인가 접근 감지 (n회)"` 제목을 붙여 크롤러 이름으로 띄운다. `taunts` 에는 본문만 쓴다.
- 진행 표시는 "인증 키 조각 n/7" (1~7단계에서 하나씩, 8단계는 조합).
- 단계 화면은 프롤로그의 블로그 안이다 (2026-12-01 시안 D): 단계 하나 = 비공개 글 한 편, 정답 입력 = 댓글란, 상태 = 옆줄 위젯. 퍼즐은 `.post-body .puzzle` 안에 그려지고, 밝은 색 토큰(`--panel-2`, `--fg`, `--border` …)을 받는다. 퍼즐 색은 이 토큰으로만 쓰면 블로그에 맞게 칠해진다.

## 2. 진행 저장 (localStorage `f12escape:progress`)

[src/core/state.js](../src/core/state.js) 의 `Progress`:
```js
{
  sessionId, nickname, startedAt,   // startedAt 은 서버 시각 (ISO)
  stage: 1,                         // 8단계 통과 후 9
  stageEnteredAt,                   // ms
  fragments: { 1: 'test1' },
  hints: { 1: 2 },                  // 단계별 사용 힌트 수
  hintTexts: { 1: ['...', '...'] }, // 서버에서 받은 힌트 문구 (다시 보기용)
  gameOver: true,                   // 시간 조작이 드러난 판. 게임오버 화면만 나온다 (평소에는 없음)
  wrong: { 1: 3 },                  // 단계별 오답 수
  stageTimes: { 1: 53000 },         // 단계별 소요 ms
  result: null | { finalTime, rank } // /api/verify 결과
}
```

저장 지키기 ([src/core/keep.js](../src/core/keep.js)): 진행과 장면 저장은 localStorage · sessionStorage · 메모리에 같이 적는다. 플레이어가 Application 탭에서 지우거나 값을 망가뜨린 뒤 새로고침하면 사본에서 되살린다. 저장이 아예 막힌 브라우저에서만 새로고침 확인 창을 띄운다.

### 2-1. 프롤로그 저장 (localStorage `f12escape:prologue`)

진행 저장은 `/api/start` 뒤에야 생기므로, 그 전인 프롤로그는 별도 키에 둔다. [src/screens/prologue-state.js](../src/screens/prologue-state.js) (정씨)
```js
{
  scene: 'library',      // library → monitor → archive → glitch → trapped
  nickname: '익명',       // 로그인 화면에서 받은 이름
  printed: ['waiting'],  // 이미 출력한 콘솔 메시지 키 (새로고침 뒤 다시 출력)
}
```
- 흐름: 시작 → 로그인(이름 입력) → 프롤로그 → **`/api/start` 호출** → `createProgress` → 1단계. 프롤로그 키는 이때 지운다.
- **기록은 1단계부터 잰다.** 프롤로그 시간은 기록에 들어가지 않는다.
- 이름이 `/api/start` 에서 거절(400)되면 프롤로그 마지막 화면에서 다시 받는다.
- 시작할 때 `f12escape:progress` 가 있으면 단계 화면, 없고 `f12escape:prologue` 가 있으면 프롤로그를 이어 간다.
- 개발용: 개발 서버에서만 `?reset`(모두 지움), `?scene=archive`(그 장면부터), `?stage=6`(그 단계부터, 서버 없이 개발용 진행 생성), `?timeloop`(시간선 연출 → 게임오버), `?interlude=after-3`(그 이야기 장면부터, 끝나면 이어지는 단계로. `?interlude=ending` 은 다 깬 개발용 진행을 만들고 결말 → 클리어 화면). 배포판에서는 무시한다.

### 2-2. 이야기 장면 (데이터 [src/content/interludes.js](../src/content/interludes.js) · 저장 localStorage `f12escape:scenes`)

2026-11-24 결정 3. 단계 사이·4단계 반전·결말에 화면 전체를 덮어 트는 장면. 재생은 [src/ui/interlude.js](../src/ui/interlude.js), 언제 트는지는 [src/screens/stage.js](../src/screens/stage.js) (정씨).

장면 id
| id | 언제 |
|---|---|
| `after-N` | N단계 통과 연출 직후, N+1단계로 넘어가기 전 (`afterStage(N)`). 데이터에 없으면 건너뛴다 |
| `reveal` | 4단계에서 쿠키를 admin 으로 바꾼 순간 (0.5초마다 확인. 새로고침 불필요). `stage4.js` 가 `ctx.playScene('reveal')` |
| `ending` | 8단계 탈출 뒤 결말. ESCAPE COMPLETE 연출 뒤 클리어 화면(`screens/clear.js`)이 처음 그려질 때 튼다. 보는 중 새로고침하면 클리어 화면이 다시 튼다 |

장면 = 조각(beat) 배열. 조각 하나:
```js
{
  lines: [{ speaker: 'developer', text: '...' }],   // 대사창 (없어도 됨)
  log: { title: 'crawler.log', lines: [{ at: '2016-11-24 23:59', text: '...', speaker: 'crawler', delay: 700 }] }, // 로그 재생
  screen: { url: 'http://...', title: '...', body: ['...'] },   // 모형 화면 (log 와 둘 중 하나)
  reveal: true,   // 이 조각부터 개발자·크롤러 진짜 이름
  fx: 'shutdown', // 조각을 시작하기 전에 앞 조각 화면이 가로줄로 접히며 꺼진다 (서버 종료). 그 뒤 바탕은 검정
  backdrop: 'library', // 막 뒤 배경: 'library'(프롤로그 도서관 사진) | 'black'. 다음 조각에도 이어진다
}
```
- 로그가 다 찍히면 대사가 이어진다. 대사 없는 모형 화면·로그는 클릭을 기다린다.
- "장면 건너뛰기"·Esc 로 언제든 장면 전체를 건너뛴다 (처음 보는 장면도). 다시 보기는 없다.

저장 [src/screens/scenes-state.js](../src/screens/scenes-state.js) — 진행 저장(`f12escape:progress`)과 분리된 키
```js
{
  seen: ['after-1', 'reveal'],  // 본 장면 (건너뛴 장면 포함). 다시 틀지 않는다
  pending: ['after-2'],         // 틀기 시작했는데 아직 안 끝난 장면. 새로고침하면 단계 화면이 처음부터 다시 튼다
  revealed: true,               // 4단계 반전을 봤는지 → 화자 진짜 이름 (5단계 이상이면 장면을 안 봤어도 true 취급)
}
```
- "처음부터 다시"·새 게임·개발용 주소에서 이 키도 지운다.
- 장면을 보는 시간은 기록(서버 시작 시각 기준)에 들어간다. 단계별 시간에는 넣지 않으려고, 단계 통과 뒤 장면이 끝나면 다음 단계의 `stageEnteredAt` 을 다시 잡는다.

### 2-3. 크롤러 흔적 (데이터 [src/content/crawler.js](../src/content/crawler.js) · 2026-11-24 결정 4)
저장하는 것은 없다. 단계 화면(`screens/stage.js`)이 데이터대로 연출한다.

| 종류 | 언제 | 무엇을 |
|---|---|---|
| A. 되돌리기 | `REVERT_STAGES` 에 든 단계에서 **정답을 맞힌 직후** | mount 직후 찍어 둔 퍼즐 화면(`.puzzle` 의 innerHTML)과 지금이 다르면, 0.65초 지직거린 뒤 처음 모습으로 되돌리고 콘솔에 `revertLog(id)`. 그다음 통과 연출. 고친 게 없으면 바로 통과 연출 |
| B. 콘솔 흔적 | 단계 화면에 들어올 때마다 (새로고침 포함) | `STAGE_TRACES` 의 1~N단계 줄을 모두 `[crawler]` 회색 로그로. 단계 자체 콘솔 로그보다 먼저 |

- 퍼즐을 푸는 도중에는 되돌리지 않는다. 화면이 스스로 바뀌는 단계(3·7단계 등)는 `REVERT_STAGES` 에 넣지 않는다 (고친 게 없어도 "복구"가 떠 버린다).
- 퍼즐 안의 흔적(지워진 글 등)은 각 단계 담당이 자기 단계 파일에서 직접 넣는다.

## 3. API

모든 응답은 JSON, `Cache-Control: no-store`. 에러는 `{ error: '코드' }`.
`.env.local` 에 Supabase 값이 없으면 `mock: true` 가 붙은 가짜 응답을 준다 (프론트 개발용).
- 405: `{ "error": "method_not_allowed" }` (각 API 제목에 적힌 메서드와 다르게 요청했을 때. 예: POST API 에 GET)

### POST /api/start
세션을 만들고 서버 시각으로 시작 시각을 기록.
- 요청: `{ "nickname": "익명" }` (1~16자)
- 201: `{ "sessionId": "uuid", "startedAt": "2026-11-04T02:17:53.155Z" }`
- 400: `{ "error": "invalid_nickname" }` (길이, 비속어, 제작진 사칭, 안 보이는 글자·번지는 글자. [api/_lib/profanity.js](../api/_lib/profanity.js))
- 429: `{ "error": "too_many_starts" }` — 같은 IP 에서 1시간에 100번 초과 ([migrations/005](../supabase/migrations/005_rate_limit.sql) 를 돌린 뒤부터)

### GET /api/stage5
5단계 퍼즐용. **항상 실패 상태 코드**를 보내지만 본문·헤더에 단서를 담는다. 화면(`src/stages/stage5.js`)은 `res.ok` 만 보고 본문을 읽지 않는다.
- 403: `{ "error": "access_denied", "message", "file", "key_tail": "열쇠 뒷부분", "note", "maintenance" }` + 헤더 `X-Archive-Key: 열쇠 앞부분`
- `maintenance` 에 8단계에서 쓸 주소 `POST /system/terminate` 가 적혀 있다 (뒷문 복선)
- 정답 = 헤더 값 + `key_tail`. 바꿀 때는 [api/stage5.js](../api/stage5.js) 의 두 상수와 stage5.js 의 `answerHash` 를 같이 바꾼다

### POST /api/hint
힌트를 하나 내주고 사용 수를 서버에 기록한다. 같은 힌트를 다시 받아도 감점은 늘지 않는다.
- 요청: `{ "sessionId": "uuid", "stage": 1~8, "index": 0~2 }`
- 200: `{ "text": "..." }` · 400: `invalid_body` | `invalid_session` · 500: `db_error`
- 화면은 200 을 받은 뒤에만 감점한다. 실패하면 감점 없이 다시 누르면 된다.

### POST /api/progress
단계 화면을 그릴 때마다 진행 저장을 서버 기록과 맞춰 본다 ([src/core/sync.js](../src/core/sync.js)).
- 요청: `{ "sessionId", "startedAt", "stage", "fragments" }` (진행 저장 값 그대로)
- 200: `{ "ok": true, "stage": 4 }` 또는 `{ "ok": false, "tampered": true }` → 시간선 연출 → 게임오버
- `stage` 는 조각의 해시가 1단계부터 이어서 맞는 데까지로 계산한 진짜 단계 (1~8). 화면의 단계와 다르면 화면이 그 단계로 옮긴다. `stage` 숫자나 조각을 고쳐 본 플레이어는 게임오버가 아니라 제자리로 돌아온다 (mock 에는 `stage` 가 없다)
- 400: `invalid_body` | `invalid_session` · 500: `db_error`. 에러·통신 실패로는 게임을 막지 않는다.

조작으로 보는 것 (정상 플레이에서 나올 수 없는 것만. 한 번 걸린 세션은 되돌아오지 않는다)
1. `startedAt` 이 `sessions.started_at` 과 다르다
2. 시작한 지 5분이 안 된 세션이 5단계 이상을 한꺼번에 가져온다 (다 푼 뒤 새 세션으로 바꿔치기)

애매하면 게임오버가 아니라 **랭킹에서만 뺀다**: 통과 기록이 빠진 단계가 있다 · 서버가 잰 단계 사이가 10초보다 짧다 · `startedAt` 을 보내지 않는 예전 화면.

### POST /system/terminate (= POST /api/verify)
최종 키 검증 + 기록 계산. 8단계에서 **플레이어가 콘솔로 직접** 보낸다 (2026-11-24 결정 1).
배포는 [vercel.json](../vercel.json) 의 rewrite, 로컬은 [vite.config.js](../vite.config.js) 플러그인이 [api/verify.js](../api/verify.js) 로 넘긴다. Network 탭 주소는 `/system/terminate` 그대로 보인다. `/api/verify` 로 보내도 같다.

| 구분 | 내용 |
|---|---|
| 플레이어가 쓰는 본문 | `{ "key": "..." }` — `fetch('/system/terminate', { method: 'POST', body: JSON.stringify({ key }) })` |
| 화면이 덧붙이는 필드 | `sessionId`, `hints`, `stageTimes`, `startedAt`, `stage`, `fragments` (형식은 아래 검증 규칙). 정씨의 fetch 감싸기가 8단계 동안만 붙인다 |
| 정답 필드 이름 | `key`. 넘어가는 동안 `answer` 도 받는다 (`key` 가 있으면 `key` 우선) |
| Content-Type | 헤더 없이 보내면 브라우저가 `text/plain` 으로 보낸다. 서버는 문자열 본문도 JSON 으로 풀어 읽는다 |
| 200 정답 | `{ "ok": true, "finalTime": 2450000, "rank": 3, "message": "..." }` — finalTime 은 ms, 랭킹 제외 기록이면 `rank: null`. `hints` 는 서버가 센 단계별 힌트 수 |
| 200 오답 | `{ "ok": false, "message": "..." }` |
| 200 시간 조작 | `{ "ok": false, "tampered": true, "message": "..." }` → 게임오버 |
| 400 | `{ "error": "invalid_body", "message" }` 본문을 못 읽음·`key` 없음·형식 오류 / `{ "error": "invalid_session", "message" }` 세션 정보 없이 보냄·없는 세션 |
| 429 | `{ "error": "too_many_attempts", "message" }` 세션당 오답 50번을 넘었을 때 |
| 500 | `{ "error": "db_error" \| "final_answer_not_configured" }` (Production 에 `FINAL_ANSWER` 가 없을 때) |
| message | 콘솔에서 응답을 열어 본 플레이어가 읽는 이야기 문구. 문구는 형씨, 위치는 [api/_lib/terminate-messages.js](../api/_lib/terminate-messages.js) |

- 화면 쪽 감싸기: [src/screens/terminate-fetch.js](../src/screens/terminate-fetch.js). 8단계 화면이 설치하고 떠날 때 원래 `fetch` 로 돌려놓는다. 경로가 `/system/terminate`·`/api/verify` 인 같은 출처 `POST` 만 손대고(문자열·URL·`Request` 모두), 본문이 JSON 객체 문자열일 때만 기록용 필드를 덧붙인다(같은 이름이면 화면 값 우선). 플레이어에게는 원래 응답을 그대로 돌려준다.
- 화면의 결과 처리: 200 정답 → 진행 저장에 `result` → ESCAPE COMPLETE → 결말 장면 → 클리어 화면 · 200 오답 → 크롤러 오답 경고 · 400 → 주인공 독백으로 응답을 열어 보라고 유도 · 429 → 차단 안내 · 그 밖·네트워크 오류 → 서버 응답 없음 안내
- 서버 계산: `finalTime = (now - sessions.started_at) + penaltyMsFromHints(hints)` ([src/core/rules.js](../src/core/rules.js) 공용)
- `Content-Type: application/json` 을 붙였는데 본문이 깨진 JSON 이면 Vercel 이 함수까지 오기 전에 400 (본문 없음)을 보낸다. 로컬 플러그인도 똑같이 한다.

검증 규칙
- 이미 클리어한 세션: 키를 다시 검사하지 않고 `{ ok: true, finalTime, rank, message }` 를 돌려준다. finalTime 은 처음 저장된 값 그대로, rank 는 그 기록의 **지금** 순위 (뒤에 더 빠른 사람이 오면 내려간다). 랭킹에서 빠진 기록이면 `rank: null`.
- 오답 제한: 오답마다 세션의 오답 횟수를 1 올린다. 50번을 넘으면 정답 여부와 상관없이 429.
- hints: 키는 단계 번호 1~8, 값은 0~3 정수. 벗어나면 400 `invalid_body`.
- stageTimes: 키는 1~8, 값은 0 이상 정수. 기록용으로 저장만 하고 finalTime 계산에는 쓰지 않는다. key 는 200자 이하.
- sessionId 가 없거나, uuid 모양이 아니거나, DB 에 없으면 400 `invalid_session`.
- 처리 순서: 요청 검사 → 세션 조회 → 이미 클리어했으면 저장된 결과 → 오답 제한(429) → 오답 기록 또는 클리어 처리. DB 쪽은 함수 `finish_session_v2` 하나(한 트랜잭션)로 처리하고, 같은 세션의 동시 요청은 행 잠금으로 하나씩 처리된다.
- 이상 기록: 시작(`sessions.started_at`)부터 **10분** 안에 클리어하면 기록은 저장하되 랭킹에 넣지 않고 `rank: null`. (2026-11-26 1분 → 5분, 2026-12-21 5분 → 10분)

알려진 한계
- 플레이어가 fetch 대신 XHR 등으로 보내면 화면이 세션 정보를 못 붙여 400 `invalid_session` 이 된다. 힌트 3이 fetch 를 분명히 알려 준다.
- 저장소가 공개라서 GitHub 에서 힌트 문구와 1~7단계 조각을 읽을 수 있다. 브라우저 F12 로는 안 보인다.
- 정답을 미리 아는 사람이 10분을 기다려 다시 풀거나 스크립트로 요청을 흉내 내면 좋은 기록을 남길 수 있다. 이상한 기록은 [operations.md](operations.md) 4절대로 지운다. 새 세션을 따로 만들어 그쪽으로 힌트를 받는 것도 막지 못한다.

### GET /api/ranking
- 200: `{ "rankings": [{ "rank": 1, "nickname": "익명", "finalTime": 1820000, "hintsUsed": 0 }] }` (상위 50명, finalTime 오름차순)
- 순위 = 나보다 기록이 좋은 사람 수 + 1. 기록이 같으면 같은 순위 (1, 2, 2, 4). `/system/terminate` 의 `rank` 와 같은 규칙
- 500: `{ "error": "db_error" }`
- Vercel Cron 이 하루 한 번 부른다 ([vercel.json](../vercel.json)). Supabase 무료 프로젝트 일시정지 방지

### POST /api/feedback
플레이어 의견 저장. 시작 화면 "의견 보내기" 창과 클리어 화면 아래 폼 (`src/ui/feedback.js`)
- 요청: `{ "message": "1~1000자", "rating": 1~5 | null, "page": "start" | "clear", "sessionId": "uuid" | null, "website": "" }`
- 201: `{ "ok": true }` (mock 이면 `mock: true`)
- 400: `{ "error": "invalid_feedback" }` — 빈 의견·1000자 초과·보이지 않는 문자(줄바꿈·탭 제외)·page·rating 범위
- 429: `{ "error": "too_many_feedback" }` — 1시간에 한 세션 5개, 한 IP 20개, 전체 300개 초과
- `website` 는 사람 눈에 안 보이는 입력칸. 값이 있으면 봇으로 보고 201 만 주고 저장하지 않는다
- `sessionId` 가 없거나 지워진 세션이면 세션 없이 저장한다

## 4. DB ([supabase/schema.sql](../supabase/schema.sql))
- `sessions(id, nickname, started_at, finished_at, hints_used, wrong_attempts, stage_times, final_time, server_hints, checkpoints, tampered_at)`
- `rankings(session_id, nickname, final_time, hints_used, created_at)`
- `feedback(id, created_at, session_id, page, rating, message)` ([migrations/003](../supabase/migrations/003_feedback.sql)). 세션을 지워도 의견은 남는다 (`on delete set null`)
- `rate_limits(key, window_start, hits)` · 함수 `hit_rate_limit` ([migrations/005](../supabase/migrations/005_rate_limit.sql)): IP 별 횟수 제한. IP 원문은 저장하지 않는다. 005 를 안 돌린 DB 에서는 제한 없이 동작한다
- RLS 켜고 정책 없음 → service_role(서버)만 접근.
- 함수 `finish_session(...)` ([migrations/002](../supabase/migrations/002_finish_session.sql)): `/api/verify` 의 DB 처리. 실행 권한은 service_role 만.
- 함수 `record_hint` · `check_progress` · `finish_session_v2` ([migrations/004](../supabase/migrations/004_anti_tamper.sql)): 힌트 기록, 조작 검사, 최종 키 처리. 004 를 안 돌린 DB 에서는 API 가 예전 `finish_session` 으로 처리한다 (조작 검사 없음).
- 스키마를 바꿀 때는 `supabase/migrations/` 에 번호를 붙인 새 파일을 만들고, `schema.sql` 에도 최종 모양을 반영한다.
