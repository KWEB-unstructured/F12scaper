// 담당: 김씨 · 종합 (최종 자물쇠)
// 2026-11-24 결정 1: 정답 입력창이 없다. 플레이어가 콘솔에서 직접 종료 요청을 보내 탈출한다.
//   fetch('/system/terminate', { method: 'POST', body: JSON.stringify({ key: '조합한 키' }) })
// 화면(정씨, screens/stage.js)이 8단계 동안 fetch 를 감싸 본문에 sessionId·hints·stageTimes 를 덧붙이고,
// 서버(api/verify.js)가 환경변수 FINAL_ANSWER 와 비교한다. 최종 키는 클라이언트 어디에도 없다.
// 이 파일은 글 본문만 그린다: "서버 점검 중" 화면과, 그 사이에 남은 개발자의 글 조각(모은 조각·조합 규칙·종료 요청·개발자 메시지).
// 블로그 전체가 무너진 연출(글 머리 깨짐·메뉴·옆줄)은 화면(screens/stage.js, .is-broken)이 맡는다.
// 주소 /system/terminate 는 5단계 실패 응답에 복선이 있다.
//
// 조합 규칙 (2026-12-01 형씨 확정): 각 조각의 첫 글자를 HTML 주석의 순서대로 이은 뒤 거꾸로 읽는다 (3단계 "거울" 수미상관).
//   1단계 HTML 주석과 같은 모양으로 끝나는 수미상관. 순서는 공개돼도 괜찮다(글자는 각 단계 정답에서만 나온다).
//   규칙대로 만든 최종 키는 Vercel 환경변수 FINAL_ANSWER 에만 넣는다. 키 원문은 레포에 적지 않는다.
//   1~7단계 정답이나 아래 READ_ORDER 를 바꾸면 최종 키도 바뀐다 → 김씨에게 새 값을 따로 전한다.
import { speakerName } from '../content/characters.js';

/** 개발자가 남긴 조합 규칙. 줄마다 하나씩 보여 준다. */
const RULE = ['각 조각의 첫 글자를 하나씩 모아 이어 붙이면 문이 열린다.', '단, 읽는 순서는 화면에 보이는 대로가 아니다.'];

/** 조각을 읽는 순서 (단계 번호). 화면에는 안 보이고 Elements 의 HTML 주석에만 있다 */
const READ_ORDER = [3, 7, 2, 1, 6, 4, 5];

/** 반쯤 지운 종료 요청. 주소는 5단계 응답의 maintenance, key 는 조합한 7글자 */
const COMMAND_BLANK = "fetch('/______/_________', { method: 'POST', body: JSON.stringify({ key: '_______' }) })";

/** 개발자가 남긴 메시지 (2026-11-24 결정 문구) */
const DEVELOPER_NOTE = '저는 HTML밖에 쓸 수 없습니다. 이 문은 당신 쪽에서만 열 수 있어요.';

/** @type {import('./types.js').Stage} */
export default {
  id: 8,
  title: '서버 점검 중',
  tool: '종합',
  toolUsage: '', // 새 기능이 없는 단계라 클리어 카드에서 뺀다
  // 화자를 적지 않은 대사·힌트는 주인공 독백. TODO(형씨): 문구 확정
  guide: [
    '블로그가… 무너지고 있어. 메뉴도 글 목록도 다 깨졌어.',
    '그런데 점검 화면 사이로 개발자가 남긴 글 조각이 보여. 지금까지 모은 키 조각도 전부 여기 있어.',
    '입력할 곳은 없고, 서버에 보낼 명령이 반쯤 지워진 채 적혀 있네. 빈칸을 채워서 Console(콘솔) 에서 보내라는 건가?',
  ],
  answerHash: null,
  input: false,
  verify: 'terminate',
  hints: [
    '규칙대로 첫 글자를 모았는데 말이 안 되는 단어가 나와. 처음 그 메모처럼, 화면 말고 코드 쪽에 순서가 숨어 있을지도.',
    '조합 규칙 위에서 오른쪽 클릭 → "검사". Elements(요소) 탭에서 바로 아래 <!-- --> 에 읽는 순서가 있어. 주소 빈칸은 5단계에서 거절당한 응답에 적혀 있었지.',
    "주석의 순서대로 각 조각의 첫 글자를 이은 다음, 3단계처럼 거꾸로 읽자. 그 값을 Console(콘솔) 에 fetch('/system/terminate', { method: 'POST', body: JSON.stringify({ key: '거꾸로 읽은 값' }) }) 로 보내자.",
  ],
  taunts: ['종료 키 불일치. 비인가 종료 시도를 기록합니다.', '조합이 맞지 않습니다. 접근이 계속되면 차단됩니다.'],
  mount(el, ctx) {
    el.innerHTML = `
      <div class="crash">
        <p class="crash-code">500 · 서버 점검 중</p>
        <p class="crash-sub">페이지를 불러오는 중 문제가 발생했습니다. 일부 내용만 표시됩니다.</p>
      </div>
      <div class="scrap">
        <p class="puzzle-label">수집한 키 조각</p>
        <ul data-fragments style="list-style: none; padding: 0; margin: 0"></ul>
      </div>
      <div class="scrap">
        <p class="puzzle-label">자물쇠 조합 규칙</p>
        <div data-rule></div>
        <!-- 끝까지 와 줘서 고마워요. 조각을 읽는 순서: ${READ_ORDER.join(' · ')}. 열쇠는 거울 속에 있어요. -->
      </div>
      <div class="scrap">
        <p class="puzzle-label">서버 종료 요청</p>
        <pre data-command style="white-space: pre-wrap; word-break: break-all; margin: 0"></pre>
      </div>
      <div class="scrap">
        <p class="puzzle-label" data-note-who></p>
        <p data-note></p>
      </div>
      <p class="puzzle-empty" data-dev hidden></p>
    `;

    // 조각은 플레이어가 입력한 값이라 innerHTML 로 넣지 않는다 (CLAUDE.md 규칙 9)
    const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
    el.querySelector('[data-fragments]').replaceChildren(
      ...[1, 2, 3, 4, 5, 6, 7].map((id) => {
        const li = make('li', `${id}단계 · `);
        li.append(make('code', ctx.fragments[id] ?? '—'));
        return li;
      }),
    );
    el.querySelector('[data-rule]').replaceChildren(...RULE.map((line) => make('p', line)));
    el.querySelector('[data-command]').textContent = COMMAND_BLANK;
    // 8단계는 4단계 반전 뒤라 개발자의 이름이 드러난 상태다
    el.querySelector('[data-note-who]').textContent = `${speakerName('developer', true)}의 메시지`;
    el.querySelector('[data-note]').textContent = DEVELOPER_NOTE;

    // 개발 서버에서만 보인다. 빌드하면 import.meta.env.DEV 가 false 로 바뀌어 이 블록이 통째로 빠진다
    if (import.meta.env.DEV) {
      const dev = el.querySelector('[data-dev]');
      dev.textContent = '개발용: 최종 키는 .env.local 의 FINAL_ANSWER, 비어 있으면 test8';
      dev.hidden = false;
    }
  },
};
