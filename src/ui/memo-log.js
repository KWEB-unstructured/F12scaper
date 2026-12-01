// 담당: 정씨 · 기록 창 (단계 화면의 "기록"). 지난 단계부터 지금까지의 혼잣말·도움말·크롤러 댓글을 다시 본다.
// 2016년 블로그식 팝업 (흰 상자 · 회색 선 · × 와 [닫기]). 문구는 '<' 가 들어갈 수 있어 textContent 로만 넣는다.

/**
 * @typedef {{ kind: 'say' | 'hint' | 'crawler', text: string, label?: string }} LogItem
 * @typedef {{ title: string, note?: string, current?: boolean, items: LogItem[] }} LogGroup
 */

/**
 * 기록 창을 연다. Esc·바깥 클릭·닫기 버튼으로 닫힌다.
 * @param {HTMLElement} container 창을 붙일 곳 (화면을 떠나면 같이 사라진다)
 * @param {LogGroup[]} groups 단계 순서대로
 * @param {{ title: string, sub: string, close: string, empty: string }} labels
 * @returns {() => void} 닫기
 */
export function openMemoLog(container, groups, labels) {
  const prevFocus = document.activeElement;
  const make = (tag, props) => Object.assign(document.createElement(tag), props);

  const el = make('div', { className: 'modal memo-log' });
  el.innerHTML = `
    <section class="memo-box" role="dialog" aria-modal="true" aria-labelledby="memo-title">
      <div class="memo-head">
        <h2 id="memo-title" data-title></h2>
        <span class="memo-sub" data-sub></span>
        <button type="button" class="memo-x" data-x>×</button>
      </div>
      <div class="memo-body" data-body></div>
      <div class="memo-foot"><button type="button" data-close></button></div>
    </section>`;
  el.querySelector('[data-title]').textContent = labels.title;
  el.querySelector('[data-sub]').textContent = labels.sub;
  el.querySelector('[data-x]').setAttribute('aria-label', labels.close);
  const closeBtn = el.querySelector('[data-close]');
  closeBtn.textContent = labels.close;

  const body = el.querySelector('[data-body]');
  const filled = groups.filter((g) => g.items.length || g.current);
  if (!filled.some((g) => g.items.length)) body.append(make('p', { className: 'memo-empty', textContent: labels.empty }));
  for (const g of filled) {
    const box = make('div', { className: 'memo-group' });
    const head = make('p', { className: 'memo-group-title', textContent: g.title });
    if (g.note) head.append(' ', make('span', { className: g.current ? 'memo-now' : 'memo-got', textContent: g.note }));
    const list = make('ul', { className: 'memo-list' });
    for (const item of g.items) {
      const li = make('li', { className: `memo-${item.kind}` });
      if (item.label) li.append(make('b', { textContent: item.label }), ' · ');
      li.append(item.text);
      list.append(li);
    }
    box.append(head, list);
    body.append(box);
  }
  container.append(el);
  closeBtn.focus();
  // 지금 단계(맨 아래)부터 보이게
  body.scrollTop = body.scrollHeight;

  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    el.remove();
    if (prevFocus instanceof HTMLElement && prevFocus.isConnected) prevFocus.focus();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };
  document.addEventListener('keydown', onKey, true);
  closeBtn.addEventListener('click', close);
  el.querySelector('[data-x]').addEventListener('click', close);
  el.addEventListener('click', (e) => {
    if (e.target === el) close();
  });
  return close;
}
