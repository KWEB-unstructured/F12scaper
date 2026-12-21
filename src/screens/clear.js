// 담당: 정씨 · 클리어 화면 (2026-12-17 시안 G1 · 도서관 열람 영수증)
// 처음 들어오면 결말 장면(content/interludes.js 의 'ending')을 먼저 틀고 기록을 보여 준다.
// 8단계 통과 → ESCAPE COMPLETE(screens/stage.js) → 결말 장면(도서관 모니터) → 클리어 화면. 장면 도중 새로고침해도 여기서 다시 튼다.
//
//   .clear-page       화면 전체 (어두운 도서관 색). 넓으면 영수증 | 제목·기록·버튼·도구, 좁으면 제목 → 영수증 → 나머지
//     .receipt        열람실 이용 영수증: 입실·퇴실 · 단계별 시간 · 소계 · 도움말 · 합계 · 바코드
//     .clear-head     ESCAPE COMPLETE · 탈출 성공 · 한 줄
//     .clear-side     기록 칸 3개 · 버튼(랭킹 · 기록 공유 · 처음부터 다시) · 오늘 익힌 개발자 도구
//     .clear-after    제작진의 말(+ 후속작 응원) | 의견 보내기
// 문구는 content/story.js 의 CLEAR. 닉네임·단계 제목처럼 바뀌는 글자는 textContent 로만 넣는다.
import { loadProgress, resetProgress } from '../core/state.js';
import { clearScenes, loadScenes, beginScene, endScene } from './scenes-state.js';
import { playInterlude } from '../ui/interlude.js';
import { sfx } from '../ui/sound.js';
import { setMusic } from '../ui/music.js';
import { INTERLUDES } from '../content/interludes.js';
import { speakerName } from '../content/characters.js';
import { totalHintsUsed, penaltyMs } from '../core/game.js';
import { formatDuration } from '../core/format.js';
import { STAGES } from '../stages/index.js';
import { ETHICS_NOTICE, CLEAR_TITLE, CLEAR, GAME_OVER, SUPPORT, FEEDBACK } from '../content/story.js';
import { createFeedbackForm } from '../ui/feedback.js';
import { createSupportButton } from '../ui/support.js';

const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const pad = (n) => String(n).padStart(2, '0');
/** 시각 → "2026-12-17 21:03" (플레이어 컴퓨터 시간대) */
const formatClock = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
/** 영수증 줄: 왼쪽 글자 · 오른쪽 글자 */
const receiptRow = (left, right, className = 'receipt-row') => {
  const row = make('div', { className });
  row.append(make('span', { textContent: left }), make('span', { textContent: right }));
  return row;
};
/** "Elements(요소) — HTML 주석" → "Elements · HTML 주석" (도구 목록은 짧은 이름으로) */
const shortTool = (tool) => tool.replace(/\s*\([^)]*\)/g, '').replace(' — ', ' · ');
/** "[JavaScript] 디버그용 함수 정리" → "디버그용 함수 정리" (영수증 한 줄에 들어가게 머리표를 뺀다) */
const shortTitle = (title) => title.replace(/^\[[^\]]*\]\s*/, '');

/** 결말 장면이 막 끝났는지 (그때만 영수증 출력 소리를 낸다. 랭킹에서 돌아올 때는 조용히) */
let justEnded = false;

export function renderClear(root, { go }) {
  const p = loadProgress();
  if (!p?.result) return go('start');

  const ending = INTERLUDES.ending;
  if (ending?.length && !loadScenes().seen.includes('ending')) {
    beginScene('ending');
    setMusic(null); // 결말은 서버가 꺼지며 정적으로
    // 결말은 4단계 반전 뒤라 진짜 이름을 쓴다
    const scene = playInterlude(root, ending, { nameOf: (key) => speakerName(key, true) });
    let left = false;
    scene.done.then(() => {
      if (left) return;
      endScene('ending');
      justEnded = true;
      renderClear(root, { go });
    });
    return () => {
      left = true;
      scene.destroy();
    };
  }

  return renderReceipt(root, { go, p });
}

/**
 * 영수증 화면. 클리어 화면과 게임오버 화면(screens/gameover.js)이 같이 쓴다.
 * over 면 시간·순위 자리에 전부 NULL 을 적고, 공유·후원 버튼 대신 까닭을 보여 준다.
 * @param {HTMLElement} root
 * @param {{ go: (name: string) => void, p: import('../core/state.js').Progress, over?: boolean }} opts
 */
export function renderReceipt(root, { go, p, over = false }) {
  const NULL = GAME_OVER.null;
  const { finalTime, rank } = p.result ?? { finalTime: 0, rank: null };
  const hints = totalHintsUsed(p);
  const penalty = penaltyMs(p);
  const startedAt = new Date(p.startedAt);
  /** 시간 표시. 게임오버면 무엇이든 NULL */
  const show = (ms) => (over ? NULL : formatDuration(ms));
  const time = show(finalTime);

  root.innerHTML = `
    <section class="clear-page${over ? ' is-over' : ''}">
      <div class="clear-wrap">
        <div class="clear-top">
          <div class="clear-head">
            <p class="clear-kicker" data-kicker></p>
            <h1 data-title></h1>
            <p class="clear-lead" data-lead></p>
          </div>
          <section class="receipt" data-receipt>
            <p class="receipt-title" data-receipt-title></p>
            <p class="receipt-sub" data-receipt-sub></p>
            <hr />
            <div data-visit></div>
            <hr />
            <ol class="receipt-list" data-times></ol>
            <hr />
            <div data-sum></div>
            <hr />
            <div data-crawler></div>
            <div class="receipt-code" aria-hidden="true"></div>
            <p class="receipt-stamp" data-stamp hidden></p>
          </section>
          <div class="clear-side">
            <div>
              <dl class="clear-stats" data-stats></dl>
              <p class="clear-stats-note" data-stats-note hidden></p>
            </div>
            <div class="clear-actions">
              <button type="button" class="primary" data-ranking></button>
              <button type="button" data-share></button>
              <button type="button" data-reset></button>
            </div>
            <section>
              <h2 class="clear-h2" data-tools-title></h2>
              <ul class="clear-tools" data-tools></ul>
            </section>
          </div>
        </div>
        <div class="clear-after">
          <aside class="clear-letter" data-support>
            <h2 data-support-title></h2>
            <div class="clear-letter-body" data-support-body></div>
          </aside>
          <section class="opinion-box" data-opinion>
            <h2 data-opinion-title></h2>
            <p class="opinion-intro" data-opinion-intro></p>
          </section>
        </div>
        <p class="clear-notice" data-notice></p>
      </div>
    </section>`;

  const $ = (sel) => root.querySelector(sel);
  $('[data-kicker]').textContent = over ? GAME_OVER.kicker : CLEAR.kicker;
  $('[data-title]').textContent = over ? GAME_OVER.title : CLEAR_TITLE;
  $('[data-lead]').textContent = over ? GAME_OVER.lead : CLEAR.lead;

  // ── 영수증 ──
  $('[data-receipt]').setAttribute('aria-label', CLEAR.receiptLabel);
  $('[data-receipt-title]').textContent = CLEAR.receiptTitle;
  $('[data-receipt-sub]').textContent = CLEAR.seat;
  // 퇴실 = 시작 + 실제 걸린 시간 (최종 기록에서 도움말 감점을 뺀 값)
  const visit = [receiptRow(CLEAR.user, p.nickname)];
  if (over) {
    visit.unshift(receiptRow(CLEAR.checkIn, NULL), receiptRow(CLEAR.checkOut, NULL));
  } else if (!Number.isNaN(startedAt.getTime())) {
    visit.unshift(
      receiptRow(CLEAR.checkIn, formatClock(startedAt)),
      receiptRow(CLEAR.checkOut, formatClock(new Date(startedAt.getTime() + finalTime - penalty))),
    );
  }
  $('[data-visit]').replaceChildren(...visit);
  $('[data-times]').replaceChildren(
    ...STAGES.map((s) => {
      const li = make('li');
      li.append(
        make('span', { textContent: pad(s.id) }),
        make('span', { className: 'receipt-name', textContent: shortTitle(s.title) }),
        make('span', { textContent: show(p.stageTimes[s.id] ?? 0) }),
      );
      return li;
    }),
  );
  $('[data-sum]').replaceChildren(
    receiptRow(CLEAR.subtotal, show(finalTime - penalty)),
    receiptRow(CLEAR.hints(hints), over ? NULL : `+${formatDuration(penalty)}`),
    receiptRow(CLEAR.total, time, 'receipt-row receipt-total'),
  );
  $('[data-crawler]').replaceChildren(receiptRow(CLEAR.crawler, over ? GAME_OVER.crawlerCount : CLEAR.crawlerCount));
  if (over) {
    $('[data-stamp]').textContent = GAME_OVER.stamp;
    $('[data-stamp]').hidden = false;
  }

  // ── 기록 칸 · 버튼 · 도구 ──
  const stat = (label, value, className = '') => {
    const box = make('div', { className: `clear-stat ${className}`.trim() });
    box.append(make('dt', { textContent: label }), make('dd', { textContent: value }));
    return box;
  };
  $('[data-stats]').replaceChildren(
    stat(CLEAR.statTime, time),
    stat(CLEAR.statRank, over ? NULL : rank ? CLEAR.rank(rank) : CLEAR.rankNone, 'is-rank'),
    stat(CLEAR.statHints, CLEAR.hintCount(hints)),
  );
  if (!over && !rank) {
    $('[data-stats-note]').textContent = CLEAR.rankNoneWhy;
    $('[data-stats-note]').hidden = false;
  }
  // 같은 목록 자리에 클리어는 익힌 도구, 게임오버는 까닭
  const tools = over ? GAME_OVER.why : STAGES.filter((s) => s.toolUsage).map((s) => [shortTool(s.tool), s.toolUsage]);
  $('[data-tools-title]').textContent = over ? GAME_OVER.whyTitle : CLEAR.toolsTitle(tools.length);
  $('[data-tools]').replaceChildren(
    ...tools.map(([name, text]) => {
      const li = make('li');
      li.append(make('b', { textContent: name }), make('span', { textContent: text }));
      return li;
    }),
  );

  // 기록·버튼 아래, 구분선 뒤에 제작진의 말(+ 후속작 응원 버튼)과 의견 칸을 나란히 둔다. 기록보다 앞에 나서지 않게 한다
  $('[data-support-title]').textContent = SUPPORT.clearTitle;
  $('[data-support-body]').replaceChildren(...(over ? GAME_OVER.letter : SUPPORT.clearBody).map((text) => make('p', { textContent: text })));
  if (!over) $('[data-support]').append(createSupportButton({ className: 'is-warm' }));
  // 의견 보내기: 이 판의 세션과 같이 저장해서 기록(단계 시간 등)과 함께 볼 수 있게 한다
  $('[data-opinion-title]').textContent = FEEDBACK.title;
  $('[data-opinion-intro]').textContent = FEEDBACK.intro;
  $('[data-opinion]').append(createFeedbackForm({ page: 'clear', sessionId: p.sessionId }));
  $('[data-notice]').textContent = ETHICS_NOTICE;

  const ranking = $('[data-ranking]');
  const share = $('[data-share]');
  const reset = $('[data-reset]');
  ranking.textContent = CLEAR.ranking;
  share.textContent = CLEAR.share;
  reset.textContent = CLEAR.reset;
  if (over) {
    // 공유할 기록이 없다. 가장 먼저 할 일은 다시 시작
    share.hidden = true;
    reset.classList.add('primary');
    ranking.classList.remove('primary');
    reset.after(ranking);
  }
  ranking.addEventListener('click', () => go('ranking'));
  reset.addEventListener('click', () => {
    resetProgress();
    clearScenes();
    go('start');
  });
  // 기록 공유: 클립보드에 기록 한 줄 + 주소를 넣는다. 클립보드가 막힌 환경(일부 휴대폰 브라우저)만 공유 창을 연다.
  // PC 크롬에도 공유 창(navigator.share)이 있지만, 윈도우 공유 창보다 복사가 익숙해서 복사를 먼저 쓴다
  let shareTimer = 0;
  share.addEventListener('click', async () => {
    const text = CLEAR.shareText(time, rank);
    const url = location.origin;
    let label = CLEAR.shared;
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
    } catch {
      try {
        if (!navigator.share) throw new Error('no share');
        await navigator.share({ text, url });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return; // 공유 창을 그냥 닫은 경우
        label = CLEAR.shareFailed;
      }
    }
    share.textContent = label;
    if (label === CLEAR.shared) sfx('copied');
    clearTimeout(shareTimer);
    shareTimer = setTimeout(() => (share.textContent = CLEAR.share), 2000);
  });

  setMusic(over ? 'dark' : 'warm');
  // 결말 바로 뒤: 영수증이 위에서부터 한 줄씩 인쇄되어 나온다 (base.css .receipt.is-printing, 소리와 박자를 맞춤)
  if (justEnded) {
    justEnded = false;
    $('[data-receipt]').classList.add('is-printing');
    sfx('print');
  }

  return () => clearTimeout(shareTimer);
}
