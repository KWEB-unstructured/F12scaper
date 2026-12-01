// 담당: 정씨 · 후속작 응원 (시작 화면 아래 한 줄 · 클리어 화면 "제작진의 말")
// 이 게임은 PC 전용이고 카카오페이 송금은 휴대폰 앱에서 하므로, 버튼을 누르면 QR 창을 띄워 휴대폰으로 찍게 한다.
// 휴대폰으로 보는 사람을 위해 링크도 같이 둔다. 문구·링크·QR 경로는 content/story.js 의 SUPPORT.
// 게임 화면을 가리지 않도록 막대·떠 있는 상자를 쓰지 않는다. 화면 흐름 안에 버튼 하나로만 둔다.
// 클래스 이름에 sponsor·donate 를 쓰지 않는다 (광고 차단 목록이 자주 숨긴다. CLAUDE.md 규칙 8).
import { SUPPORT } from '../content/story.js';

const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);

/**
 * "후속작 응원하기" 버튼. 누르면 QR 창이 뜬다. 링크가 비어 있으면 "준비 중"으로 막힌다.
 * @param {{ className?: string }} [opts] 화면에 맞는 버튼 모양 (시작 화면은 글자 링크, 클리어 화면은 테두리 버튼)
 * @returns {HTMLButtonElement}
 */
export function createSupportButton({ className = '' } = {}) {
  const btn = make('button', { type: 'button', className: `support-open ${className}`.trim(), textContent: SUPPORT.openLabel });
  if (!SUPPORT.url) {
    btn.disabled = true;
    btn.title = SUPPORT.notReady;
  }
  // 창은 body 에 붙인다. 시작 화면처럼 transform·filter 가 걸린 요소 안에 넣으면 position: fixed 가 그 요소 기준이 되어 가운데에 안 뜬다
  btn.addEventListener('click', () => openSupportDialog(document.body));
  return btn;
}

/** QR 창. 확인 창(ui/modal.js)과 같은 모양을 쓴다. Esc·바깥 클릭으로 닫힌다 */
function openSupportDialog(container) {
  const prevFocus = document.activeElement;
  const el = make('div', { className: 'modal' });
  const box = make('div', { className: 'modal-box support-dialog' });
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', SUPPORT.dialogTitle);
  const qr = make('img', { className: 'support-qr', src: SUPPORT.qr, alt: SUPPORT.qrAlt, width: 176, height: 176 });
  const link = make('a', { className: 'support-link', href: SUPPORT.url, target: '_blank', rel: 'noopener noreferrer', textContent: SUPPORT.dialogLink });
  const closeBtn = make('button', { type: 'button', textContent: SUPPORT.closeLabel });
  box.append(
    make('h2', { textContent: SUPPORT.dialogTitle }),
    make('p', { className: 'support-dialog-note', textContent: SUPPORT.dialogNote }),
    qr,
    make('p', { className: 'support-dialog-hint', textContent: SUPPORT.dialogHint }),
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
