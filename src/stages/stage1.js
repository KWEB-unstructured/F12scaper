// 담당: 정씨 · Elements (HTML 주석)
// 프롤로그에서 내용이 안 보이던 비공개 글 "다음에 올 사람에게"가 그대로 이어진다.
// 화면에는 제목뿐이고, 개발자가 남긴 메모(첫 번째 조각)는 제목 바로 아래 HTML 주석에 있다.
// 정답을 바꾸면 아래 주석과 answerHash 를 같이 바꾼다. 대사·힌트는 초안 (TODO(형씨): 다듬기)

/** @type {import('./types.js').Stage} */
export default {
  id: 1,
  title: '다음에 올 사람에게',
  tool: 'Elements(요소) — HTML 주석',
  toolUsage: '배포된 페이지의 마크업을 직접 보고, 화면에 안 보이는 요소나 남은 주석을 확인한다.',
  // 대사는 화자를 적지 않으면 주인공 독백이다 (content/characters.js 의 DEFAULT_SPEAKER)
  guide: [
    // 프롤로그 마지막 콘솔 메시지("첫 번째 메모는 이 페이지 속에… Elements 탭에서")를 이어받는 주인공 독백
    '아까 내용이 안 보이던 그 비공개 글이야. 메모가 이 페이지 속에 있다고 했지…',
    '개발자 도구의 Elements(요소) 탭에서 페이지를 들여다보자. 화면에 안 보이는 것도 거기엔 다 있을 거야.',
  ],
  answerHash: 'eaac0b2ce3672099af7981fe6c8eba5967ef37276ec2dfca05086cad8ef91199', // 원문은 아래 HTML 주석 (최종 키 첫 글자 담당)
  mount(el) {
    // 주석은 .puzzle 의 직속 자식으로, 보이는 문장 바로 아래에 둔다.
    // → 문장을 "검사"하면 Elements 에서 바로 다음 줄에 보인다. 더 깊이 넣지 않는다.
    el.innerHTML = `
      <p class="puzzle-label">2016-11-24 · 비공개 글</p>
      <p class="puzzle-text">다음에 올 사람에게</p>
      <!-- 여기까지 와 줘서 고마워요. 첫 번째 조각: entry -->
      <p class="puzzle-empty">이 글은 화면에 표시되지 않습니다.</p>
    `;
  },
};
