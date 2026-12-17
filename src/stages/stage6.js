// 담당: 정씨 · 기기 모드 (반응형)
// 블로그의 "모바일 스킨 적용 안내" 글. 화면 너비 375px 이하(모바일 스킨)에서만 비공개 글이 열리고 개발자의 메시지와 여섯 번째 조각이 보인다.
// 문장이 HTML 에 없고 CSS 로만 붙는 것 = 원본 HTML 만 읽는 크롤러는 못 읽는 곳 (프롤로그 블로그 글의 떡밥)
//
// 퍼즐 구조
// - 코드 문장은 HTML 에 없다. src/styles/stages.css 6단계 구역의 @media (max-width: 375px) 안에서
//   .board-secret::after { content: ... } 로만 붙는다. → Elements 를 봐도 안 보이고, 화면 폭을 실제로 줄여야 풀린다.
// - 정답 원문은 stages.css 에 있다 (퍼즐 안에 숨긴 원문, CLAUDE.md 규칙 7 예외).
//   정답을 바꾸면 stages.css 의 content 문자열과 아래 answerHash 를 같이 바꾼다.
// - 기기 모드로 새로고침해도 모바일 안내로 튕기지 않는다: main.js 는 진행 중이면 모바일 감지를 하지 않는다.
// 대사·힌트는 초안. TODO(형씨): 다듬기

/** @type {import('./types.js').Stage} */
export default {
  id: 6,
  title: '모바일 스킨 적용 안내',
  tool: '기기 모드 (반응형)',
  toolUsage: '모바일 화면 크기를 흉내 내서 반응형 레이아웃이 깨지지 않는지 확인한다.',
  // 본게임 구간이라 어느 기능을 쓸지는 말하지 않는다
  guide: [
    '모바일 스킨? PC 화면이라고 글 하나를 가려 버리네.',
    '이것도 개발자가 일부러 이렇게 만든 걸까. 화면을 작게 만들 방법이 있을 텐데…',
  ],
  answerHash: '977ce4ea8df7529b08a963f419a2dc276e5044e14e8976e4a6fbd915064368c3', // 원문은 stages.css 의 content
  hints: [
    '이 글은 화면 크기에 따라 보여 주는 내용이 달라지는 것 같아.',
    '개발자 도구 왼쪽 위의 휴대폰·태블릿 모양 아이콘(기기 툴바, Ctrl+Shift+M)을 눌러 봐.',
    '기기 툴바 위쪽 Dimensions(크기) 목록에서 iPhone SE 를 고르거나, 너비 칸에 375 를 넣어 봐. 비공개 글이 맨 위로 올라오면 거기 적힌 여섯 번째 조각을 입력하자.',
  ],
  // 오답 경고는 크롤러가 말한다
  taunts: ['PC 환경에서는 열람이 제한됩니다.', '모바일 인증이 확인되지 않았습니다. 이 접근은 기록됩니다.'],
  mount(el) {
    el.innerHTML = `
      <p>블로그에 모바일 스킨을 적용했습니다. 휴대폰으로 들어오면 글이 더 잘 보여요.</p>
      <div class="board">
        <p class="board-title">모바일 스킨 미리보기</p>
        <p class="board-notice">📱 이 글은 모바일 화면에서만 보입니다.<br />지금 화면에서는 일부 내용이 표시되지 않습니다.</p>
        <p class="board-ok">📱 모바일 스킨 적용됨 · 비공개 글 열림</p>
        <ul class="board-list">
          <li><span class="board-tag">[공지]</span><span class="board-subject">모바일 스킨 적용</span><span class="board-date">2016-05-02</span></li>
          <li><span class="board-tag">[공지]</span><span class="board-subject">PC 화면 일부 글 숨김 안내</span><span class="board-date">2016-11-20</span></li>
          <li class="board-locked"><span class="board-tag">[비공개]</span><span class="board-subject board-secret"></span><span class="board-date">모바일 전용</span></li>
        </ul>
      </div>
    `;
  },
};
