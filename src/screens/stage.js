// 담당: 정씨(화면 구성·디자인) · 형씨(진행 규칙은 core/game.js)
// 단계 화면: 프롤로그의 그 블로그(THE ARCHIVE) 안에 갇힌 화면 (2026-12-01 시안 D). 단계 하나 = 비공개 글 한 편.
// 가짜 브라우저 창·위 HUD 막대는 없앴다. 플레이어는 이미 화면 "안"에 들어와 있다.
//
//   .game.blog
//     .blog-head      머리 막대 (#222): 사이트 이름 · 메뉴 글자 · ☰ (처음부터 다시)
//     .blog-strip     좁은 화면(600px 이하)에서만: 옆줄을 접은 한 줄 (방문자 · 시간 · 조각)
//     .blog-scroll    본문 + 옆줄 (여기만 스크롤된다)
//       .post-body    글 머리(분류·날짜·제목) + .puzzle
//         .puzzle     퍼즐이 mount 되는 곳. 단계 파일들이 .puzzle[data-puzzle] 을 전제로 하므로 바꾸지 않는다.
//                     Elements 에서 찾기 쉽도록 DOM 에서 옆줄보다 앞에 둔다
//       .reply        댓글란 = 정답 입력. 크롤러 경고는 여기 댓글로 달린다 (+ 화면 가장자리 붉게)
//       .side         옆줄 (#eee): VISITOR · 머문 시간 · 인증 키 조각 · 비공개 글 목록 · 최근 메모(→ 기록 창. 기록 창을 여는 곳은 여기 하나)
//     .say            ctx.say 혼잣말: 블로그 위에 겹쳐 뜨는 짧은 자막
//     .dlg            단계를 처음 시작할 때 시작 대사 · 도움말을 대사창으로 (ui/dialogue.js)
//     (8단계)         입력칸 없음. 콘솔 fetch('/system/terminate') 를 감싸 결과를 받는다 (screens/terminate-fetch.js)
//                     .game 에 .is-broken 이 붙고, 블로그 틀이 이미지 깨짐 → DB 오류 → 한글 깨짐 순으로 무너진다 (wreckBlog)
//     크롤러 흔적    단계에 들어올 때 콘솔 로그, 통과 직후 고쳐 둔 퍼즐 화면 되돌리기 (content/crawler.js · 결정 4)
//     .il             이야기 장면 (ui/interlude.js). 단계 통과 뒤 'after-N', 4단계 반전 'reveal' 등을 화면 전체에 덮어 튼다
//
// 블로그 색은 styles/base.css 의 "단계 화면" 구역에서 퍼즐 토큰(--panel-2, --fg …)을 밝게 다시 정해서 입힌다.
// 퍼즐 영역에는 블로그 전용 규칙이 걸리지 않게 한다 (Styles 패널을 읽기 쉽게, CLAUDE.md 규칙 2).
// 화자 이름·진행률 라벨·문구는 content/ 데이터 파일에서 읽는다. 대사·힌트는 textContent 로만 넣는다.
import {
  currentStage,
  checkAnswer,
  recordWrong,
  useHint,
  openedHints,
  restoreHints,
  penaltyMs,
  completeStage,
  isFinished,
  HINT_PENALTY_MIN,
  HINTS_PER_STAGE,
  WRONG_BEFORE_HINT_SUGGEST,
  TOTAL_STAGES,
} from '../core/game.js';
import { loadProgress, resetProgress, saveProgress, getVerifyPayload } from '../core/state.js';
import { verifyFinal } from '../core/api.js';
import { syncProgress, claimOf } from '../core/sync.js';
import { playTimeLoop } from '../ui/time-loop.js';
import { formatDuration } from '../core/format.js';
import { DEFAULT_TAUNTS, HINT_SUGGEST, SERVER_DOWN, TOO_MANY_ATTEMPTS, TERMINATE_REJECTED, GAME_UI, BLOG_UI, STAGE_CLEAR, SITE_NAME } from '../content/story.js';
import { ARCHIVE } from '../content/prologue.js';
import { speakerName, DEFAULT_SPEAKER, PROGRESS_LABEL, wrongAlertTitle } from '../content/characters.js';
import { STAGES } from '../stages/index.js';
import { createDialogue } from '../ui/dialogue.js';
import { openMemoLog } from '../ui/memo-log.js';
import { playInterlude } from '../ui/interlude.js';
import { INTERLUDES, afterStage } from '../content/interludes.js';
import { confirmModal } from '../ui/modal.js';
import { isRevealed, clearScenes, loadScenes, beginScene, endScene, markRevealed } from './scenes-state.js';
import { installTerminateFetch } from './terminate-fetch.js';
import { REVERT_STAGES, revertLog, tracesUpTo } from '../content/crawler.js';
import { printCrawler } from '../ui/console-log.js';
import { sfx, isMuted, setMuted, soundIcon } from '../ui/sound.js';
import { setMusic } from '../ui/music.js';

/** 모을 수 있는 인증 키 조각 수 (1~7단계에서 하나씩, 8단계는 조합) */
const TOTAL_PIECES = TOTAL_STAGES - 1;
/** 지금까지 모은 조각 수. 현재 단계 앞의 단계를 모두 풀었으므로 stage - 1 */
const piecesOf = (stageNo) => Math.min(Math.max(stageNo - 1, 0), TOTAL_PIECES);
/** 통과 연출의 조각 칸 n 개 중 got 개 채운 표시 요소들 */
const pipsHtml = (got, extraClass = '') =>
  Array.from({ length: TOTAL_PIECES }, (_, i) => `<i class="${i < got ? 'on' : ''} ${extraClass}"></i>`).join('');
/** 옆줄의 조각 표시 (2016년 블로그 위젯처럼 글자 네모) */
const keysText = (got) => '■'.repeat(got) + '□'.repeat(TOTAL_PIECES - got);

/** 화면에 남기는 크롤러 댓글 수 (오래된 것부터 지운다. 전부는 기록 창에 남는다) */
const MAX_REPLIES = 3;
/** 옆줄 "최근 메모" 줄 수 */
const RECENT_MEMOS = 2;
/** 8단계 무너짐 단계별 시각 (ms): 이미지 깨짐 · DB 오류 · 한글 깨짐 */
const WRECK_STEP_MS = [1500, 4000, 6500];
/** 깨질 때 화면이 흔들리는 시간 (ms). styles/base.css 의 wreck-jolt 와 맞춘다 */
const WRECK_JOLT_MS = 500;

/** 대사 한 줄 → { speaker, text }. 문자열이면 기본 화자(주인공 독백) */
const toLine = (line) => (typeof line === 'string' ? { speaker: DEFAULT_SPEAKER, text: line } : { speaker: DEFAULT_SPEAKER, ...line });

/**
 * 단계 시작 대사를 대사창으로 본 적이 있는지 (탭을 닫기 전까지만 기억).
 * 4단계(쿠키 고치고 새로고침)·6단계(기기 모드 새로고침)처럼 새로고침이 퍼즐의 일부라서, 매번 다시 보여 주지 않는다.
 */
const seenKey = (p) => `f12escape:guide-seen:${p.sessionId}:${p.stage}`;
const wasGuideSeen = (p) => {
  try {
    return sessionStorage.getItem(seenKey(p)) === '1';
  } catch {
    return false;
  }
};
const markGuideSeen = (p) => {
  try {
    sessionStorage.setItem(seenKey(p), '1');
  } catch {
    /* 저장이 막힌 환경: 새로고침하면 대사창을 다시 본다 */
  }
};

/** 서버가 단계를 되돌린 직후인지. 새로 그린 화면에서 한마디 하고 지운다 */
let stageRestored = false;

export function renderStage(root, { go }) {
  const p = loadProgress();
  if (!p) return go('start');
  if (p.gameOver) return go('gameover');
  if (isFinished(p)) return go('clear');
  const stage = currentStage(p);
  const pieces = piecesOf(p.stage);
  // 개발자·크롤러의 진짜 이름은 4단계 반전 장면을 본 뒤에 보여 준다
  const nameOf = (key) => speakerName(key, isRevealed(p));
  // 프롤로그 블로그의 방문자 수에 나(1명)를 더한다: TODAY 2
  const visitors = { today: ARCHIVE.sidebar.visitors.today + 1, total: ARCHIVE.sidebar.visitors.total + 1 };

  root.innerHTML = `
    <section class="game blog">
      <header class="blog-head">
        <strong class="blog-name" data-site></strong>
        <nav class="blog-menu" aria-hidden="true" data-blog-menu></nav>
        <div class="hud-menu">
          <button type="button" class="hud-menu-btn" data-menu aria-expanded="false" aria-haspopup="true">☰</button>
          <div class="hud-menu-list" data-menu-list hidden>
            <button type="button" class="hud-sound" data-sound aria-pressed="false"></button>
            <button type="button" class="is-danger" data-reset></button>
          </div>
        </div>
      </header>

      <div class="blog-strip">
        <span>TODAY <b class="visit-me">${visitors.today}</b></span>
        <span class="timer" data-timer></span>
        <span class="strip-keys" data-strip-keys></span>
      </div>

      <div class="blog-scroll">
        <div class="blog-cols">
          <main class="post">
            <article class="post-body">
              <p class="post-meta"><span data-post-tag></span> · <span data-post-date></span> · <span class="post-locked" data-post-locked></span></p>
              <h1 class="post-title" data-title></h1>
              <p class="post-count" data-post-count></p>
              <div class="puzzle" data-puzzle></div>
            </article>

            <section class="reply">
              <p class="reply-title"><span data-reply-label></span> <span class="reply-count" data-reply-count>0</span></p>
              <ul class="reply-list" data-replies></ul>
              <form class="reply-form" data-form>
                <label for="answer" class="sr-only" data-answer-label></label>
                <input id="answer" name="answer" autocomplete="off" spellcheck="false" />
                <button type="submit" class="reply-send" data-submit></button>
              </form>
              <p class="reply-tools">
                <button type="button" class="reply-link" data-hint><span data-hint-label></span> <span class="reply-meta" data-hint-meta></span></button>
              </p>
            </section>
          </main>

          <aside class="side">
            <div class="side-box">
              <p class="side-title" data-side-visitor></p>
              <p class="side-visit-count">TODAY <b class="visit-me">${visitors.today}</b> &nbsp;/&nbsp; TOTAL ${visitors.total.toLocaleString('en-US')}</p>
              <p><span data-side-stay></span> <span class="timer" data-timer title="실제 경과 시간 + 도움말 감점"></span></p>
            </div>
            <div class="side-box">
              <p class="side-title"><span data-side-keys-label></span> (${pieces}/${TOTAL_PIECES})</p>
              <p class="side-keys" aria-hidden="true">${keysText(pieces)}</p>
            </div>
            <div class="side-box">
              <p class="side-title"><span data-side-posts></span> (${TOTAL_STAGES})</p>
              <ol class="side-posts" data-side-list></ol>
            </div>
            <div class="side-box">
              <p class="side-title"><span data-side-memo></span> <button type="button" class="reply-link side-more" data-log-open></button></p>
              <ul class="side-memos" data-side-memos></ul>
            </div>
          </aside>
        </div>
      </div>

      <p class="say" data-say role="status" hidden></p>
      <div class="alert-edge" data-edge aria-hidden="true"></div>
      <div class="clear-fx" data-clear role="status" hidden>
        <p class="clear-title" data-clear-title></p>
        <div class="clear-progress">
          <span data-clear-label></span>
          <span class="pips clear-pips" data-clear-pips aria-hidden="true"></span>
          <strong data-clear-count></strong>
        </div>
      </div>
    </section>`;

  const $ = (sel) => root.querySelector(sel);
  const $$ = (sel) => root.querySelectorAll(sel);
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const screen = $('.game');

  // ── 고정 문구 ──
  $('[data-site]').textContent = SITE_NAME;
  $('[data-blog-menu]').replaceChildren(...Object.values(ARCHIVE.menu).map((m) => make('span', { textContent: m })));
  // 8단계(콘솔 종료 요청)는 블로그가 무너진 화면이다 (아래 wreckBlog · styles/base.css .is-broken)
  const broken = stage.verify === 'terminate';
  screen.classList.toggle('is-broken', broken);
  // 배경음악: 1~3단계(반전 전) 잔잔 · 반전 뒤 ~7단계 어둡게 · 8단계 무너짐
  const musicMood = () => (broken ? 'broken' : isRevealed(p) ? 'dark' : 'calm');
  setMusic(musicMood());
  $('[data-post-tag]').textContent = BLOG_UI.postTag;
  $('[data-post-date]').textContent = BLOG_UI.postDates[stage.id - 1];
  $('[data-post-locked]').textContent = BLOG_UI.locked;
  $('[data-title]').textContent = stage.title;
  $('[data-post-count]').textContent = BLOG_UI.postCount(stage.id, TOTAL_STAGES);
  $('[data-reply-label]').textContent = BLOG_UI.replies;
  $('[data-answer-label]').textContent = GAME_UI.answerLabel;
  $('[data-menu]').setAttribute('aria-label', GAME_UI.menu);
  $('[data-reset]').textContent = GAME_UI.reset;
  $('[data-submit]').textContent = GAME_UI.submit;
  $('[data-hint-label]').textContent = GAME_UI.askBrowser;
  $('#answer').placeholder = GAME_UI.placeholder;
  $$('[data-log-open]').forEach((b) => (b.textContent = BLOG_UI.logOpen));
  $('[data-side-visitor]').textContent = BLOG_UI.visitor;
  $('[data-side-stay]').textContent = BLOG_UI.stay;
  $('[data-side-keys-label]').textContent = PROGRESS_LABEL;
  $('[data-side-posts]').textContent = BLOG_UI.posts;
  $('[data-side-memo]').textContent = BLOG_UI.memo;
  $('[data-strip-keys]').textContent = `${keysText(pieces)} ${pieces}/${TOTAL_PIECES}`;
  $('[data-strip-keys]').setAttribute('aria-label', `${PROGRESS_LABEL} ${pieces}/${TOTAL_PIECES}`);

  // 옆줄 비공개 글 목록: 푼 글은 제목, 지금 글은 굵게, 나머지는 잠김. 누를 수 있는 링크로 만들지 않는다 (가짜 단서가 되지 않게)
  $('[data-side-list]').replaceChildren(
    ...STAGES.map((s) => {
      if (s.id < stage.id) return make('li', { className: 'is-done', textContent: s.title });
      if (s.id === stage.id) return make('li', { className: 'is-now', textContent: s.title });
      return make('li', { className: 'is-locked', textContent: `🔒 ${BLOG_UI.lockedPost}` });
    }),
  );

  // ── 메모(기록): 이 단계에서 나온 혼잣말·도움말·크롤러 댓글. 옆줄 "최근 메모"와 기록 창이 읽는다 ──
  /** @type {import('../ui/memo-log.js').LogItem[]} */
  const memos = [];
  const labelOf = (speaker) => (speaker === DEFAULT_SPEAKER ? undefined : nameOf(speaker));
  const hintMemo = (text, i) => ({ kind: 'hint', label: GAME_UI.hintLabel(i + 1, HINTS_PER_STAGE), text });
  const guideMemos = (s) => s.guide.map(toLine).map(({ speaker, text }) => ({ kind: 'say', label: labelOf(speaker), text }));

  const renderRecent = () => {
    const recent = memos.filter((m) => m.kind !== 'crawler').slice(-RECENT_MEMOS);
    $('[data-side-memos]').replaceChildren(...recent.map((m) => make('li', { textContent: m.text })));
  };
  const pushMemo = (memo) => {
    memos.push(memo);
    renderRecent();
  };
  memos.push(...guideMemos(stage));
  const savedHints = openedHints(p);
  savedHints.forEach((text, i) => memos.push(hintMemo(text, i)));
  renderRecent();
  // 문구가 빠져 있으면(예전에 시작한 판) 다시 받아 기록에 채운다. 못 받아도 게임에는 지장이 없다
  if (savedHints.length < (p.hints[stage.id] ?? 0)) {
    restoreHints(p)
      .then((texts) => texts.slice(savedHints.length).forEach((text, i) => pushMemo(hintMemo(text, savedHints.length + i))))
      .catch(() => {});
  }

  // ── 8단계: 블로그가 실제 웹사이트처럼 무너진다 (퍼즐 영역은 건드리지 않는다) ──
  const wreckTimers = [];

  /**
   * 이미지 깨짐 → DB 오류 → 한글 깨짐 순서로 무너지고, 그 상태로 8단계를 푼다.
   * 이 게임에서 처음 들어올 때만 약 6.5초에 걸쳐 차례로 보여 주고, 새로고침하면 무너진 모습으로 바로 시작한다.
   * 머문 시간 · 인증 키 조각 · 최근 메모 · 기록 버튼 · 도움말 버튼은 글자가 읽히게 둔다 (진행에 필요하다).
   */
  function wreckBlog() {
    // 프로필 사진: 깨진 데이터라 엑박 + 대체 글자만 보인다. 주소를 요청하지 않아 콘솔에 빨간 줄이 생기지 않는다
    const avatar = make('img', { className: 'side-avatar', alt: 'profile.jpg', width: 72, height: 72 });
    $('.side').prepend(avatar);
    const dbError = () => make('p', { className: 'db-error', textContent: 'Error establishing a database connection' });
    // UTF-8 글자를 Windows-1252 로 잘못 읽은 모습 (예: 잡담 → ìž¡ë‹´)
    const mojibake = (s) => new TextDecoder('windows-1252').decode(new TextEncoder().encode(s));
    const steps = [
      () => {
        avatar.src = 'data:image/jpeg;base64,/9j/AA==';
        screen.classList.add('wreck-img');
      },
      () => {
        $('.side-visit-count').replaceWith(dbError());
        $('[data-side-list]').replaceWith(dbError());
      },
      () => {
        const targets = ['[data-post-tag]', '[data-post-locked]', '[data-post-count]', '[data-side-stay]', '[data-side-posts]', '[data-side-memo]', '[data-reply-label]', '[data-blog-menu] span'];
        targets.forEach((q) => $$(q).forEach((el) => (el.textContent = mojibake(el.textContent))));
      },
    ];
    const sounds = ['wreckImg', 'wreckDb', 'wreckText'];
    // 게임(세션 ID + 시작 시각)마다 한 번. 개발용 ?stage= 는 세션 ID 가 늘 dev-local 이라 시작 시각까지 넣는다
    const seenKey = `f12-wreck-seen:${p.sessionId}:${p.startedAt}`;
    let seen = false;
    try {
      seen = sessionStorage.getItem(seenKey) === '1';
      sessionStorage.setItem(seenKey, '1');
    } catch {
      /* 저장소를 못 쓰면 매번 처음처럼 보여 준다 */
    }
    if (seen) {
      steps.forEach((step) => step());
      return;
    }
    sceneChain.then(() => {
      if (destroyed) return;
      steps.forEach((step, i) =>
        wreckTimers.push(
          setTimeout(() => {
            step();
            sfx(sounds[i]);
            // 깨지는 순간 화면이 지지직 흔들린다 (styles/base.css .wreck-jolt)
            screen.classList.remove('wreck-jolt');
            void screen.offsetWidth;
            screen.classList.add('wreck-jolt');
            wreckTimers.push(setTimeout(() => screen.classList.remove('wreck-jolt'), WRECK_JOLT_MS));
          }, WRECK_STEP_MS[i]),
        ),
      );
    });
  }

  /** 기록 창: 지난 단계는 시작 대사 + 연 도움말, 지금 단계는 이번에 나온 메모 전부 */
  const openLog = () => {
    setMenu(false);
    const groups = STAGES.filter((s) => s.id <= stage.id).map((s) => {
      if (s.id === stage.id) return { title: `${s.id}. ${s.title}`, note: BLOG_UI.logNow, current: true, items: memos };
      const opened = openedHints(p, s.id).map(hintMemo);
      return { title: `${s.id}. ${s.title}`, note: BLOG_UI.logGot(s.id), items: [...guideMemos(s), ...opened] };
    });
    openMemoLog(screen, groups, { title: BLOG_UI.logTitle, sub: BLOG_UI.logSub, close: BLOG_UI.close, empty: BLOG_UI.logEmpty });
  };
  $$('[data-log-open]').forEach((b) => b.addEventListener('click', openLog));

  // ── ctx.say: 혼잣말 한 줄 → 블로그 위에 겹쳐 뜨는 짧은 자막. 몇 초 뒤(또는 누르면) 사라지고 메모에 남는다 ──
  const sayEl = $('[data-say]');
  let sayTimer = 0;
  const say = (line) => {
    const { speaker, text } = toLine(line);
    const label = labelOf(speaker);
    sayEl.dataset.speaker = speaker;
    sayEl.replaceChildren(make('span', { className: 'say-who', textContent: `${label ?? BLOG_UI.me} ›` }), ' ', text);
    sayEl.hidden = false;
    sayEl.classList.remove('is-new');
    void sayEl.offsetWidth;
    sayEl.classList.add('is-new');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => (sayEl.hidden = true), Math.max(4000, text.length * 110));
    pushMemo({ kind: 'say', label, text });
  };
  sayEl.addEventListener('click', () => (sayEl.hidden = true));

  // ── 크롤러 경고: 댓글란에 크롤러 댓글이 달린다 + 화면 가장자리 붉게 ──
  // 4단계 반전 전에는 "알 수 없는 프로세스", 반전 뒤에는 "크롤러"
  let replyCount = 0;
  const taunt = (text, count) => {
    const title = count ? wrongAlertTitle(count) : '';
    const li = make('li', { className: 'reply-item' });
    li.dataset.speaker = 'crawler';
    li.append(
      make('span', { className: 'reply-avatar' }),
      make('div', { className: 'reply-main' }),
    );
    const main = li.lastElementChild;
    const head = make('p', { className: 'reply-head' });
    head.append(make('b', { textContent: nameOf('crawler') }), ' ', make('span', { className: 'reply-time', textContent: `· ${BLOG_UI.now}` }));
    main.append(head);
    if (title) main.append(make('p', { className: 'alert-title', textContent: title }));
    main.append(make('p', { className: 'reply-text', textContent: text }));
    const list = $('[data-replies]');
    list.append(li);
    while (list.children.length > MAX_REPLIES) list.firstElementChild.remove();
    $('[data-reply-count]').textContent = String(++replyCount);
    li.classList.add('is-new');
    li.scrollIntoView({ block: 'nearest' });
    const edge = $('[data-edge]');
    edge.classList.remove('is-on');
    void edge.offsetWidth;
    edge.classList.add('is-on');
    sfx('wrong');
    pushMemo({ kind: 'crawler', label: nameOf('crawler'), text: title ? `${title}. ${text}` : text });
  };

  // ── 도움말(힌트): 주인공이 스스로 떠올리는 생각으로, 대사창에 띄운다 ──
  const hintBtn = $('[data-hint]');
  let hintLoading = false;
  const renderHintButton = () => {
    const used = p.hints[p.stage] ?? 0;
    const total = HINTS_PER_STAGE;
    hintBtn.disabled = hintLoading || used >= total;
    $('[data-hint-meta]').textContent = GAME_UI.askMeta(used, total, HINT_PENALTY_MIN[used]);
  };

  // ── 시작 대사: 처음이면 대사창, 이미 봤으면 옆줄 "최근 메모"와 기록 창에만 ──
  const guideLines = stage.guide.map(toLine);
  const dialogue = createDialogue(screen, { nameOf });
  const focusAnswer = () => {
    if (!form.hidden) form.answer.focus({ preventScroll: true });
  };

  // ── 타이머: 서버 시작 시각 기준 + 힌트 패널티 ──
  const tick = () => {
    const text = formatDuration(Date.now() - Date.parse(p.startedAt) + penaltyMs(p));
    $$('[data-timer]').forEach((el) => (el.textContent = text));
  };
  tick();
  const interval = setInterval(tick, 1000);

  // ── 이야기 장면 (2026-11-24 결정 3) ──
  // 장면은 줄을 세워 하나씩 튼다. 본 장면(건너뛴 장면 포함)은 다시 틀지 않고,
  // 보던 중 새로고침하면 scenes-state 의 남은 장면(pending)을 단계 화면을 그릴 때 처음부터 다시 튼다.
  // 장면을 보는 시간도 기록에 들어간다 (서버는 시작 시각 기준). 다만 단계별 시간에는 넣지 않으려고,
  // 단계 통과 뒤 장면이 끝나면 다음 단계에 들어온 시각을 장면이 끝난 시각으로 다시 잡는다.
  let destroyed = false;
  let sceneChain = Promise.resolve();
  /** @type {ReturnType<typeof playInterlude> | null} */
  let activeScene = null;
  /** @param {string} id content/interludes.js 의 장면 id. 끝나면(또는 틀 장면이 없으면) 풀리는 Promise */
  const playScene = (id) => {
    sceneChain = sceneChain.then(async () => {
      const beats = INTERLUDES[id];
      if (destroyed || !beats?.length || loadScenes().seen.includes(id)) return;
      beginScene(id);
      activeScene = playInterlude(screen, beats, {
        nameOf,
        onReveal: () => {
          markRevealed();
          setMusic(musicMood());
        },
      });
      await activeScene.done;
      activeScene = null;
      if (destroyed) return;
      endScene(id);
      if (id === 'reveal') {
        markRevealed();
        setMusic(musicMood());
      }
      if (id.startsWith('after-')) {
        p.stageEnteredAt = Date.now();
        saveProgress(p);
      }
    });
    return sceneChain;
  };
  // 지난번에 보다 만 장면부터
  loadScenes().pending.forEach(playScene);
  // 8단계 무너짐: 보다 만 이야기 장면이 있으면 그게 끝난 뒤에 무너진다
  if (broken) wreckBlog();

  // ── 단계 통과: 저장은 바로 하고, 연출(약 1.8초)이 끝나면 다음 단계로 ──
  // 화면 네 변 초록빛 → 가운데 ACCESS GRANTED 두 번 깜박 → 인증 키 조각 칸이 하나 채워짐.
  // 클릭·Enter·Space·Esc 로 넘길 수 있다. 입력창으로 맞히든 콘솔 unlock() 으로 통과하든 같은 연출.
  let solved = false;
  let clearTimers = [];
  let removeClearKeys = null;
  const CLEAR_MS = 1800;
  const PIECE_AT_MS = 800;

  const playClear = (from, to, final) =>
    new Promise((resolve) => {
      form.classList.add('granted');
      form.answer.disabled = true;
      hintBtn.disabled = true;
      sayEl.hidden = true;

      const fx = $('[data-clear]');
      $('[data-clear-title]').textContent = final ? STAGE_CLEAR.finalTitle : STAGE_CLEAR.title;
      $('[data-clear-label]').textContent = PROGRESS_LABEL;
      const pips = $('[data-clear-pips]');
      const count = $('[data-clear-count]');
      pips.innerHTML = pipsHtml(from);
      count.textContent = `${from}/${TOTAL_PIECES}`;
      fx.hidden = false;
      $('[data-edge]').classList.remove('is-on');
      $('[data-edge]').classList.add('is-grant');
      sfx('grant');

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimers.forEach(clearTimeout);
        removeClearKeys?.();
        resolve();
      };
      // 새로 얻은 조각 칸을 채운다 (8단계는 이미 7/7 이라 그대로)
      clearTimers.push(
        setTimeout(() => {
          pips.querySelectorAll('i').forEach((pip, i) => {
            if (i >= from && i < to) pip.classList.add('on', 'new');
          });
          if (to > from) sfx('piece');
          count.textContent = `${to}/${TOTAL_PIECES}`;
        }, PIECE_AT_MS),
      );
      clearTimers.push(setTimeout(finish, CLEAR_MS));

      // 넘기기: 정답을 낸 Enter 가 바로 넘기지 않도록 잠깐 뒤부터 받는다
      clearTimers.push(
        setTimeout(() => {
          const onKey = (e) => {
            if (!e.repeat && ['Enter', ' ', 'Escape'].includes(e.key)) finish();
          };
          fx.addEventListener('click', finish);
          document.addEventListener('keydown', onKey);
          removeClearKeys = () => {
            fx.removeEventListener('click', finish);
            document.removeEventListener('keydown', onKey);
          };
        }, 250),
      );
    });

  // ── 크롤러 흔적 A: 통과 직후, 플레이어가 고쳐 둔 퍼즐 화면을 처음 모습으로 되돌린다 (2026-11-24 결정 4) ──
  // 퍼즐을 푸는 도중에는 절대 되돌리지 않는다. 처음 모습은 mount 직후에 찍어 둔다(아래 puzzleSnapshot).
  const REVERT_GLITCH_MS = 650;
  const REVERT_HOLD_MS = 350;
  /** @type {string | null} */
  let puzzleSnapshot = null;
  const wait = (ms) => new Promise((r) => clearTimers.push(setTimeout(r, ms)));
  const revertPuzzle = async () => {
    const puzzle = $('[data-puzzle]');
    if (puzzleSnapshot === null || puzzle.innerHTML === puzzleSnapshot) return;
    form.answer.disabled = true;
    hintBtn.disabled = true;
    puzzle.classList.add('is-reverting');
    sfx('rewind');
    await wait(REVERT_GLITCH_MS);
    puzzle.innerHTML = puzzleSnapshot;
    printCrawler([revertLog(stage.id)]);
    await wait(REVERT_HOLD_MS);
    puzzle.classList.remove('is-reverting');
  };

  const solve = (fragment) => {
    if (solved) return;
    solved = true;
    const from = piecesOf(p.stage);
    completeStage(p, fragment);
    const final = isFinished(p);
    // (고친 화면이 있으면 크롤러가 되돌림) → 통과 연출 → 이 단계 뒤 이야기 장면(있으면) → 다음 단계
    revertPuzzle()
      .then(() => playClear(from, piecesOf(p.stage), final))
      .then(() => playScene(afterStage(stage.id)))
      .then(() => {
        if (!destroyed) go('stage');
      });
  };

  // ── 시간 조작이 드러났을 때: 시간선으로 빨려 들고 게임오버 (core/sync.js · ui/time-loop.js) ──
  let timeLoop = null;
  const loseToTime = () => {
    if (solved || destroyed || timeLoop) return;
    solved = true; // 남은 입력·연출을 막는다
    p.gameOver = true;
    p.result = null;
    saveProgress(p);
    clearInterval(interval);
    dialogue.skip();
    activeScene?.destroy();
    timeLoop = playTimeLoop(screen);
    timeLoop.done.then(() => {
      if (!destroyed) go('gameover');
    });
  };
  // ── stage·조각을 고쳤을 때: 게임오버가 아니라 서버가 확인한 단계로 옮긴다 ──
  const restoreStage = (stageNo) => {
    if (solved || destroyed) return;
    p.stage = stageNo;
    p.stageEnteredAt = Date.now();
    saveProgress(p);
    stageRestored = true;
    go('stage');
  };
  const stopSync = syncProgress(p, loseToTime, restoreStage);
  if (import.meta.env.DEV) window.addEventListener('f12dev:tampered', loseToTime, { once: true });

  const form = $('[data-form]');
  const onWrong = () => {
    // 입력칸을 잠깐 흔들어 오답을 알린다
    form.classList.remove('wrong');
    void form.offsetWidth;
    form.classList.add('wrong');
    const count = recordWrong(p);
    const taunts = stage.taunts?.length ? stage.taunts : DEFAULT_TAUNTS;
    taunt(taunts[Math.floor(Math.random() * taunts.length)], count);
    if (count === WRONG_BEFORE_HINT_SUGGEST && !p.hints[p.stage]) say(HINT_SUGGEST);
  };

  // ── 크롤러 흔적 B: 단계에 들어올 때마다 콘솔에 크롤러 로그. 단계가 갈수록 줄이 늘어난다 ──
  // 단계의 자체 콘솔 로그(3단계 등)보다 먼저 찍는다
  printCrawler(tracesUpTo(stage.id));

  const stageCleanup = stage.mount($('[data-puzzle]'), {
    complete: solve,
    verify: (input) => checkAnswer(stage, input),
    say,
    taunt: (text) => taunt(text),
    fragments: Object.freeze({ ...p.fragments }),
    playScene,
  });

  if (REVERT_STAGES.includes(stage.id)) puzzleSnapshot = $('[data-puzzle]').innerHTML;

  form.hidden = stage.input === false;
  form.addEventListener('animationend', () => form.classList.remove('wrong'));
  form.answer.addEventListener('input', () => form.classList.remove('wrong')); // 애니메이션 꺼진 환경 대비
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = form.answer.value;
    if (!input.trim()) return;
    form.answer.value = '';

    if (stage.verify === 'server') {
      try {
        const res = await verifyFinal({
          sessionId: p.sessionId,
          answer: input,
          hints: p.hints,
          stageTimes: { ...p.stageTimes, [stage.id]: Date.now() - p.stageEnteredAt },
        });
        if (!res.ok) return onWrong();
        p.result = { finalTime: res.finalTime, rank: res.rank };
        solve(input);
      } catch (err) {
        taunt(err.status === 429 ? TOO_MANY_ATTEMPTS : SERVER_DOWN);
      }
      return;
    }

    if (await checkAnswer(stage, input)) solve(input);
    else onWrong();
  });

  // ── 8단계: 콘솔에서 보내는 종료 요청을 감싼다 (2026-11-24 결정 1) ──
  // 플레이어는 key 만 보내고, 기록용 정보는 여기서 덧붙인다. 결과는 플레이어 콘솔과 별개로 화면이 받아서 처리한다.
  let restoreFetch = null;
  if (stage.verify === 'terminate') {
    restoreFetch = installTerminateFetch({
      extra: () => {
        // 기록용 필드만 골라 넘긴다. 나머지(...rest)를 넘기면 getVerifyPayload 의 정답 필드 이름이 answer → key 로
        // 바뀌었을 때 빈 key 가 플레이어의 key 를 덮어써서 항상 오답이 된다
        const { sessionId, hints, stageTimes } = getVerifyPayload(p, '');
        return { sessionId, hints, stageTimes, ...claimOf(p) };
      },
      onResult: ({ status, data }) => {
        if (solved || destroyed) return;
        if (status === 200 && data?.tampered) return loseToTime();
        if (status === 200 && data?.ok) {
          if (data.hints) p.hints = data.hints; // 서버가 센 힌트 수가 기준 (감점도 이 값으로 계산됐다)
          // 결과를 넣은 뒤 completeStage 가 저장한다. 최종 키는 저장하지 않는다
          p.result = { finalTime: data.finalTime, rank: data.rank ?? null };
          solve('');
        } else if (status === 200) onWrong();
        else if (status === 429) taunt(TOO_MANY_ATTEMPTS);
        else if (status === 400) say(TERMINATE_REJECTED);
        else taunt(SERVER_DOWN);
      },
    });
  }

  hintBtn.addEventListener('click', async () => {
    const next = p.hints[p.stage] ?? 0;
    if (hintLoading || next >= HINTS_PER_STAGE) return;
    const ok = await confirmModal(screen, {
      title: GAME_UI.hintTitle(next + 1),
      body: GAME_UI.hintBody(HINT_PENALTY_MIN[next]),
      ok: GAME_UI.hintOk,
      cancel: GAME_UI.cancel,
    });
    if (!ok) return;
    hintLoading = true;
    renderHintButton();
    let text = null;
    try {
      text = await useHint(p);
    } catch {
      if (!destroyed && !solved) say(GAME_UI.hintFailed);
    }
    hintLoading = false;
    if (destroyed || solved) return;
    renderHintButton();
    tick();
    if (!text) return;
    pushMemo(hintMemo(text, next));
    await dialogue.play([{ speaker: DEFAULT_SPEAKER, text }]);
    focusAnswer();
  });

  // ── ☰ 메뉴 ──
  const menuBtn = $('[data-menu]');
  const menuList = $('[data-menu-list]');
  const setMenu = (open) => {
    menuList.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
  };
  menuBtn.addEventListener('click', () => setMenu(menuList.hidden));
  const onDocClick = (e) => {
    if (!e.target.closest('.hud-menu')) setMenu(false);
  };
  document.addEventListener('click', onDocClick);
  // 소리 켬/끔 (시작 화면 버튼과 같은 설정을 쓴다)
  const soundBtn = $('[data-sound]');
  const showSound = () => {
    const off = isMuted();
    soundBtn.innerHTML = `${soundIcon(off)}<span>${off ? '소리 켜기' : '소리 끄기'}</span>`;
    soundBtn.setAttribute('aria-pressed', String(off));
  };
  showSound();
  soundBtn.addEventListener('click', () => {
    setMuted(!isMuted());
    showSound();
  });
  $('[data-reset]').addEventListener('click', async () => {
    setMenu(false);
    const ok = await confirmModal(screen, {
      title: GAME_UI.resetTitle,
      body: GAME_UI.resetBody,
      ok: GAME_UI.resetOk,
      cancel: GAME_UI.cancel,
      danger: true,
    });
    if (!ok) return;
    resetProgress();
    clearScenes();
    go('start');
  });

  renderHintButton();
  if (stageRestored) {
    stageRestored = false;
    say(GAME_UI.stageRestored);
  }
  // 시작 대사는 이어 트는 장면·퍼즐이 튼 장면(4단계 반전 등)이 끝난 뒤에
  sceneChain.then(() => {
    if (destroyed || solved) return;
    if (!guideLines.length || wasGuideSeen(p)) {
      focusAnswer();
    } else {
      dialogue.play(guideLines).then(() => {
        if (solved) return;
        markGuideSeen(p);
        focusAnswer();
      });
    }
  });

  return () => {
    destroyed = true;
    stopSync();
    timeLoop?.destroy();
    if (import.meta.env.DEV) window.removeEventListener('f12dev:tampered', loseToTime);
    activeScene?.destroy();
    clearInterval(interval);
    clearTimeout(sayTimer);
    clearTimers.forEach(clearTimeout);
    wreckTimers.forEach(clearTimeout);
    removeClearKeys?.();
    document.removeEventListener('click', onDocClick);
    dialogue.destroy();
    restoreFetch?.();
    stageCleanup?.();
  };
}
