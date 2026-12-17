// 담당: 정씨 · 이야기 장면의 모형 화면 (content/interludes.js 의 screen 조각)
// 가짜 창 하나: 주소창 + 제목 + 본문 줄. 퍼즐이 아니라 보여 주기만 하는 화면이다. 문구는 textContent 로만 넣는다.

/**
 * @param {{ url?: string, title: string, body: string[] }} screen
 * @returns {HTMLElement}
 */
export function renderMockScreen({ url, title, body }) {
  const win = document.createElement('div');
  win.className = 'il-window';
  win.innerHTML = `
    <div class="il-window-bar">
      <span class="il-window-dots" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="il-window-url" data-url></span>
    </div>
    <div class="il-window-body">
      <h2 data-title></h2>
      <div data-body></div>
    </div>`;
  win.querySelector('[data-url]').textContent = url ?? '';
  win.querySelector('[data-title]').textContent = title;
  win.querySelector('[data-body]').replaceChildren(
    ...body.map((text) => Object.assign(document.createElement('p'), { textContent: text })),
  );
  return win;
}

/**
 * 배경 사진(도서관) 속 모니터에 띄우는 화면. 프롤로그 블로그 장면의 가짜 브라우저(.pl-browser, prologue.css)를 그대로 쓰고,
 * 그 안에 "사이트에 연결할 수 없음" 오류 페이지를 그린다. 위치·크기는 interlude.css 의 .il-stage.is-on-monitor.
 * body 줄 가운데 대문자·밑줄로만 된 줄(ERR_NAME_NOT_RESOLVED 같은 오류 코드)은 흐린 작은 글씨로 보여 준다.
 * @param {{ url?: string, title: string, body: string[] }} screen
 * @returns {HTMLElement}
 */
export function renderMonitorScreen({ url, title, body }) {
  const wrap = document.createElement('div');
  wrap.className = 'il-monitor';
  wrap.innerHTML = `
    <div class="pl-browser">
      <div class="pl-chrome"><span class="pl-dots" aria-hidden="true">● ● ●</span><span class="pl-url" data-url></span></div>
      <div class="pl-view">
        <div class="il-neterr">
          <span class="il-neterr-icon" aria-hidden="true"></span>
          <h2 data-title></h2>
          <div data-body></div>
          <span class="il-neterr-btn" aria-hidden="true">새로고침</span>
        </div>
      </div>
    </div>`;
  wrap.querySelector('[data-url]').textContent = url ?? '';
  wrap.querySelector('[data-title]').textContent = title;
  wrap.querySelector('[data-body]').replaceChildren(
    ...body.map((text) =>
      Object.assign(document.createElement('p'), {
        textContent: text,
        className: /^[A-Z0-9_]+$/.test(text) ? 'il-neterr-code' : '',
      }),
    ),
  );
  return wrap;
}
