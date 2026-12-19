// 담당: 정씨 · 이야기 장면의 로그 재생 (content/interludes.js 의 log 조각)
// 터미널 같은 상자에 로그를 한 줄씩 찍는다. 클릭·Enter·Space 를 누르면 남은 줄을 한 번에 다 보여 준다.
// 로그 문구는 textContent 로만 넣는다.
import { sfx } from './sound.js';

const FIRST_MS = 400;
const LINE_MS = 700;
/** 끊기는 줄(cut): 첫 글자 간격 → 갈수록 이만큼씩 빨라진다 → 가장 빠른 간격 */
const CUT_FIRST_MS = 140;
const CUT_SPEEDUP = 0.82;
const CUT_MIN_MS = 28;
/** 끊긴 뒤 다음 줄까지 아무 소리 없는 정적 */
const CUT_SILENCE_MS = 900;
const BROKEN_CHARS = '█▓▒░';

/**
 * @param {HTMLElement} parent 로그 상자를 붙일 곳 (장면 화면)
 * @param {{ title?: string, lines: import('../content/interludes.js').LogLine[] }} log
 * @returns {{ done: Promise<void>, cancel: () => void }} done: 모든 줄이 찍히면 끝난다
 */
export function playLog(parent, { title, lines }) {
  const box = document.createElement('div');
  box.className = 'il-log';
  box.innerHTML = `<p class="il-log-head" data-head></p><ol class="il-log-lines" data-lines></ol>`;
  box.querySelector('[data-head]').textContent = title ?? 'log';
  const list = box.querySelector('[data-lines]');
  parent.append(box);

  let index = 0;
  let timer = 0;
  let finished = false;
  /** 지금 한 글자씩 찍고 있는 끊기는 줄을 바로 끝내는 함수 */
  let finishCut = null;
  /** @type {() => void} */
  let resolveDone;
  const done = new Promise((r) => (resolveDone = r));

  /**
   * @param {import('../content/interludes.js').LogLine} line
   * @param {boolean} [quiet] 한꺼번에 보여 줄 때는 소리 없이, 끊기는 줄도 바로 끝난 모습으로
   * @param {() => void} [onTyped] 끊기는 줄을 다 찍었을 때
   */
  const show = (line, quiet = false, onTyped) => {
    const typing = Boolean(line.cut) && !quiet;
    if (!quiet && !typing) sfx(line.speaker === 'crawler' ? 'logCrawler' : 'logLine');
    const li = document.createElement('li');
    if (line.speaker) li.dataset.speaker = line.speaker;
    if (line.at) li.append(Object.assign(document.createElement('time'), { textContent: line.at }));
    const span = Object.assign(document.createElement('span'), { textContent: typing ? '' : line.text });
    li.append(span);
    if (line.cut && !typing) li.classList.add('is-cut', 'no-flash');
    list.append(li);
    list.scrollTop = list.scrollHeight;
    if (typing) typeCut(li, span, line.text, onTyped ?? (() => {}));
  };

  /**
   * 끊기는 줄: "[crawler] " 머리는 바로 보이고, 나머지는 한 글자씩 점점 빨라지며 찍힌다.
   * 뒤로 갈수록 이미 찍힌 글자가 █▓ 같은 깨진 문자로 번쩍이고, 마지막 글자에서 빨갛게 번쩍한 뒤 커서째 끊긴다.
   * @param {HTMLElement} span @param {string} text @param {() => void} onEnd
   */
  const typeCut = (li, span, text, onEnd) => {
    const head = text.match(/^\[[^\]]*\]\s*/)?.[0] ?? '';
    const body = [...text.slice(head.length)];
    let shown = 0;
    let gap = CUT_FIRST_MS;
    const render = (broken) => {
      const typed = body.slice(0, shown).map((ch, k) => {
        if (!broken || ch === ' ') return ch;
        // 진행할수록 깨진 글자가 많아진다 (마지막 두 글자는 그대로)
        return k < shown - 2 && Math.random() < (shown / body.length) * 0.45 ? BROKEN_CHARS[Math.floor(Math.random() * BROKEN_CHARS.length)] : ch;
      });
      span.textContent = head + typed.join('');
    };
    const end = () => {
      clearTimeout(timer);
      finishCut = null;
      shown = body.length;
      render(false);
      li.classList.add('is-cut');
      onEnd();
    };
    const step = () => {
      shown += 1;
      render(true);
      if (shown >= body.length) {
        sfx('cutEnd');
        return end();
      }
      sfx('cutTick', { level: shown / body.length });
      gap = Math.max(CUT_MIN_MS, gap * CUT_SPEEDUP);
      timer = setTimeout(step, gap);
    };
    render(false);
    finishCut = end;
    timer = setTimeout(step, gap);
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    box.removeEventListener('click', showAll);
    document.removeEventListener('keydown', onKey);
    box.classList.add('is-done');
    resolveDone();
  };

  const next = () => {
    if (index >= lines.length) return finish();
    const line = lines[index++];
    // 끊기는 줄은 다 찍힌 뒤 정적을 두고 다음 줄로
    if (line.cut) show(line, false, () => (timer = setTimeout(next, Math.max(line.delay ?? 0, CUT_SILENCE_MS))));
    else {
      show(line);
      timer = setTimeout(next, line.delay ?? LINE_MS);
    }
  };

  /** @param {Event} [e] */
  function showAll(e) {
    if (finished) return;
    // 이 클릭이 장면 막까지 올라가 바로 다음 대사를 넘기지 않게 막는다
    if (e?.type === 'click') e.stopPropagation();
    clearTimeout(timer);
    finishCut?.(); // 찍던 끊기는 줄은 끝난 모습으로 (onEnd 의 다음 줄 예약은 아래 finish 가 지운다)
    clearTimeout(timer);
    // 남은 줄을 한꺼번에: 소리는 한 번만
    if (index < lines.length) sfx('logLine');
    while (index < lines.length) show(lines[index++], true);
    finish();
  }
  function onKey(e) {
    if (e.repeat || !['Enter', ' '].includes(e.key)) return;
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, button, a')) return;
    e.preventDefault();
    showAll();
  }

  box.addEventListener('click', showAll);
  document.addEventListener('keydown', onKey);
  timer = setTimeout(next, FIRST_MS);

  return { done, cancel: finish };
}
