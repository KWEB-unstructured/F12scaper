// 담당: 정씨 · 후원 막대 (시작 화면·클리어 화면)
// "카카오페이로 응원" 버튼. 이 게임은 PC 전용이고 카카오페이 송금은 휴대폰 앱에서 하므로,
// 버튼을 누르면 QR 창을 띄워 휴대폰으로 찍게 한다. 휴대폰으로 보는 사람을 위해 링크도 같이 둔다.
// 문구·링크·QR 경로는 content/story.js 의 SUPPORT (링크가 비어 있으면 그 버튼은 "준비 중"으로 막힌다)
// 클래스 이름에 sponsor·donate 를 쓰지 않는다 (광고 차단 목록이 자주 숨긴다. CLAUDE.md 규칙 8).
import { SUPPORT } from '../content/story.js';

const CLOSED_KEY = 'f12escape:support-bar-closed';
const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);

/** 이번 탭에서 막대를 닫았는지 (다음 방문에는 다시 보인다) */
export function isSupportBarClosed() {
  try {
    return sessionStorage.getItem(CLOSED_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * 후원 막대를 만든다.
 * @param {{ closable?: boolean, compact?: boolean }} [opts] closable: × 로 닫을 수 있게 (시작 화면) · compact: 문구 없이 버튼만 (클리어 화면)
 * @returns {HTMLElement}
 */
export function createSupportBar({ closable = false, compact = false } = {}) {
  const bar = make('div', { className: 'support-bar' });
  if (!compact) {
    const text = make('p', { className: 'support-text' });
    text.append(make('strong', { textContent: SUPPORT.barLead }), ` ${SUPPORT.barText}`);
    bar.append(text);
  }
  const actions = make('div', { className: 'support-actions' });
  for (const [key, method] of Object.entries(SUPPORT.methods)) {
    const btn = make('button', { type: 'button', className: `support-btn is-${key}`, textContent: method.label });
    if (!method.url) {
      btn.disabled = true;
      btn.title = SUPPORT.notReady;
    }
    // 창은 body 에 붙인다. 시작 화면처럼 transform·filter 가 걸린 요소 안에 넣으면 position: fixed 가 그 요소 기준이 되어 가운데에 안 뜬다
    btn.addEventListener('click', () => openSupportDialog(document.body, method));
    actions.append(btn);
  }
  bar.append(actions);

  if (closable) {
    const close = make('button', { type: 'button', className: 'support-close', textContent: '×' });
    close.setAttribute('aria-label', SUPPORT.closeLabel);
    close.addEventListener('click', () => {
      bar.remove();
      try {
        sessionStorage.setItem(CLOSED_KEY, '1');
      } catch {
        /* 저장이 막힌 환경: 새로고침하면 다시 보인다 */
      }
    });
    bar.append(close);
  }
  return bar;
}

/** QR 창. 확인 창(ui/modal.js)과 같은 모양을 쓴다. Esc·바깥 클릭으로 닫힌다 */
function openSupportDialog(container, method) {
  const prevFocus = document.activeElement;
  const el = make('div', { className: 'modal' });
  const box = make('div', { className: 'modal-box support-dialog' });
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', method.label);
  const qr = make('img', { className: 'support-qr', src: method.qr, alt: `${method.label} QR`, width: 200, height: 200 });
  const link = make('a', { href: method.url, target: '_blank', rel: 'noopener noreferrer', textContent: SUPPORT.dialogLink });
  const closeBtn = make('button', { type: 'button', className: 'primary', textContent: SUPPORT.closeLabel });
  box.append(
    make('h2', { textContent: method.label }),
    make('p', { className: 'support-dialog-note', textContent: SUPPORT.dialogNote }),
    qr,
    make('p', { textContent: SUPPORT.dialogHint }),
    link,
    make('div', { className: 'modal-actions' }),
  );
  box.lastChild.append(closeBtn);
  el.append(box);
  container.append(el);
  closeBtn.focus();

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
  el.addEventListener('click', (e) => {
    if (e.target === el) close();
  });
}
