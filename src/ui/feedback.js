// 담당: 정씨 · 의견 보내기 (시작 화면 창 · 클리어 화면 아래)
// 별점(선택) + 한 줄 의견 → /api/feedback. 문구는 content/story.js 의 FEEDBACK. 입력 문구는 textContent 로만 다룬다.
// 클래스 이름은 opinion-* (feedback·sponsor 같은 단어는 광고·방해 요소 차단 목록이 숨길 수 있다)
import { FEEDBACK } from '../content/story.js';
import { sendFeedback } from '../core/api.js';
import { sfx } from './sound.js';

const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);

/**
 * 의견 입력 폼을 만든다.
 * @param {{ page: 'start' | 'clear', sessionId?: string | null, onDone?: () => void }} opts
 * @returns {HTMLFormElement}
 */
export function createFeedbackForm({ page, sessionId = null, onDone }) {
  const form = make('form', { className: 'opinion-form' });
  form.noValidate = true;

  // 별점 1~5 (다시 누르면 취소)
  let rating = null;
  const stars = make('div', { className: 'opinion-stars' });
  stars.setAttribute('role', 'radiogroup');
  stars.setAttribute('aria-label', FEEDBACK.ratingLabel);
  const starBtns = [1, 2, 3, 4, 5].map((n) => {
    const b = make('button', { type: 'button', className: 'opinion-star', textContent: '★' });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', `${n}점`);
    b.addEventListener('click', () => {
      rating = rating === n ? null : n;
      paint();
    });
    return b;
  });
  const paint = () =>
    starBtns.forEach((b, i) => {
      b.classList.toggle('is-on', rating !== null && i < rating);
      b.setAttribute('aria-checked', String(rating === i + 1));
    });
  stars.append(...starBtns);

  const text = make('textarea', { className: 'opinion-text', maxLength: 1000, rows: 4, placeholder: FEEDBACK.placeholder });
  text.setAttribute('aria-label', FEEDBACK.title);
  // 봇 거르기: 사람에게는 안 보이는 입력칸. 채워져 있으면 서버가 받은 척하고 버린다
  const trap = make('input', { type: 'text', name: 'website', tabIndex: -1, autocomplete: 'off', className: 'opinion-trap' });
  trap.setAttribute('aria-hidden', 'true');
  const status = make('p', { className: 'opinion-status' });
  status.setAttribute('role', 'status');
  const submit = make('button', { type: 'submit', className: 'primary', textContent: FEEDBACK.submit });

  form.append(
    make('p', { className: 'opinion-label', textContent: FEEDBACK.ratingLabel }),
    stars,
    text,
    trap,
    make('p', { className: 'opinion-privacy', textContent: FEEDBACK.privacy }),
    make('div', { className: 'opinion-actions' }),
  );
  form.lastChild.append(submit, status);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = text.value.trim();
    if (!message) {
      status.textContent = FEEDBACK.empty;
      text.focus();
      return;
    }
    submit.disabled = true;
    status.textContent = FEEDBACK.sending;
    try {
      await sendFeedback({ message, rating, page, sessionId, website: trap.value });
      form.replaceChildren(make('p', { className: 'opinion-done', textContent: FEEDBACK.done }));
      sfx('sent');
      onDone?.();
    } catch (err) {
      status.textContent = err.status === 429 ? FEEDBACK.tooMany : FEEDBACK.failed;
      submit.disabled = false;
    }
  });
  return form;
}

/** 시작 화면: 의견 창을 띄운다. 확인 창(ui/modal.js)과 같은 모양. Esc·바깥 클릭으로 닫힌다.
 *  container 는 document.body 를 넘긴다 (transform 이 걸린 화면 안에 넣으면 가운데에 안 뜬다) */
export function openFeedbackDialog(container, { page, sessionId }) {
  const prevFocus = document.activeElement;
  const el = make('div', { className: 'modal' });
  const box = make('div', { className: 'modal-box opinion-dialog' });
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', FEEDBACK.title);
  const closeBtn = make('button', { type: 'button', className: 'opinion-close', textContent: '×' });
  closeBtn.setAttribute('aria-label', FEEDBACK.close);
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
  box.append(
    closeBtn,
    make('h2', { textContent: FEEDBACK.title }),
    make('p', { className: 'opinion-intro', textContent: FEEDBACK.intro }),
    createFeedbackForm({ page, sessionId }),
  );
  el.append(box);
  container.append(el);
  box.querySelector('textarea')?.focus();
  document.addEventListener('keydown', onKey, true);
  closeBtn.addEventListener('click', close);
  el.addEventListener('click', (e) => {
    if (e.target === el) close();
  });
}
