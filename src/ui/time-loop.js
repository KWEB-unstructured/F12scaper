// 담당: 정씨 · 시간선 연출: 시간 기록을 고친 게 드러나면, 보던 화면째로 끝없는 시간선 속에 빨려 들고 GAME OVER
//   ① 들킴   화면이 지직거리며 멈추고 "시간을 조작하려고 한 거니?" 한 글자씩
//   ② 시간선 보던 화면이 소용돌이치며 가운데로 접혀 들고, 시계 눈금판이 끝없이 이어지는 터널을 점점 빠르게 떨어진다
//   ③ 끝     화면이 한 줄로 접혀 꺼지고 GAME OVER
// 판정은 서버가 한다 (core/sync.js). 여기는 보여 주기만 한다. 언제든 버튼·Esc 로 건너뛸 수 있다.
// 문구는 content/story.js 의 TIME_LOOP, 모양은 styles/time-loop.css, 색은 디자인 토큰에서 읽는다.
import { TIME_LOOP } from '../content/story.js';
import { sfx } from './sound.js';
import { setMusic } from './music.js';

const CHAR_MS = 75;
const HOLD_MS = 1300;
const FALL_MS = 6400;
const OFF_MS = 1100; // sound.js shutdown · time-loop.css tl-crt-off 와 맞춘다
const OVER_MS = 2600;

const RINGS = 26; // 한 번에 보이는 눈금판 수
const LABELS = 90; // 떠다니는 시각 글자 수
const FAR = 14; // 가장 먼 눈금판까지의 거리

const pad = (n) => String(n).padStart(2, '0');

/**
 * @param {HTMLElement} screen 빨려 들어갈 화면
 * @returns {{ done: Promise<void>, destroy: () => void }}
 */
export function playTimeLoop(screen) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('section');
  el.className = 'tl';
  el.setAttribute('aria-label', TIME_LOOP.label);
  el.innerHTML = `
    <canvas class="tl-canvas" aria-hidden="true"></canvas>
    <p class="tl-clock" data-clock aria-hidden="true"></p>
    <p class="tl-ask" data-ask role="alert"></p>
    <p class="tl-over" data-over hidden></p>
    <button type="button" class="tl-skip" data-skip></button>`;
  const $ = (sel) => el.querySelector(sel);
  $('[data-skip]').textContent = TIME_LOOP.skip;
  $('[data-over]').textContent = TIME_LOOP.over;
  $('[data-over]').dataset.text = TIME_LOOP.over;
  document.body.append(el);

  let ended = false;
  let raf = 0;
  let stopSuck = null;
  /** 지금 기다리는 것을 바로 끝낸다 */
  let wake = () => {};
  const wait = (ms) =>
    new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      wake = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  const end = () => {
    ended = true;
    wake();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') end();
  };
  document.addEventListener('keydown', onKey);
  $('[data-skip]').addEventListener('click', end);

  async function run() {
    // ① 들킴
    setMusic(null);
    sfx('warn');
    screen.classList.add('tl-caught');
    const ask = $('[data-ask]');
    ask.setAttribute('aria-label', TIME_LOOP.ask);
    for (const [i] of [...TIME_LOOP.ask].entries()) {
      if (ended) return;
      ask.textContent = [...TIME_LOOP.ask].slice(0, i + 1).join('');
      sfx('key');
      await wait(calm ? 0 : CHAR_MS);
    }
    await wait(HOLD_MS);
    if (ended) return;

    // ② 시간선
    screen.classList.remove('tl-caught');
    screen.classList.add('tl-sucked');
    el.classList.add('is-falling');
    stopSuck = sfx('suck', { dur: FALL_MS / 1000 });
    raf = drawTimeline($('.tl-canvas'), $('[data-clock]'), calm, (id) => (raf = id));
    await wait(calm ? 2400 : FALL_MS);
    stopSuck?.();
    if (ended) return;

    // ③ 끝
    el.classList.add('is-off');
    sfx('shutdown');
    await wait(calm ? 300 : OFF_MS);
    cancelAnimationFrame(raf);
    if (ended) return;
    el.classList.add('is-over');
    $('[data-over]').hidden = false;
    sfx('reveal');
    await wait(OVER_MS);
  }

  const cleanup = () => {
    stopSuck?.();
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey);
    screen.classList.remove('tl-caught', 'tl-sucked');
    el.remove();
  };
  const done = run();
  return {
    // 다음 화면을 먼저 그린 뒤 막을 걷도록, 치우는 일은 한 박자 늦춘다 (사이에 옛 화면이 비치지 않게)
    done: done.then(() => void setTimeout(cleanup, 0)),
    destroy() {
      end();
      setTimeout(cleanup, 0);
    },
  };
}

/** 시계 눈금판 터널. 눈금판 하나 = 60칸 원. 멀리서 다가와 화면 밖으로 지나가고, 다시 맨 뒤로 간다 (끝이 없다) */
function drawTimeline(canvas, clock, calm, onFrame) {
  const g = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const token = (name) => css.getPropertyValue(name).trim();
  const colors = { bg: token('--bg'), near: token('--accent'), far: token('--danger'), ghost: token('--fg') };
  const font = token('--font-mono');

  let w = 0;
  let h = 0;
  const fit = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  fit();

  const now = new Date();
  const stamps = [`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`, ...TIME_LOOP.stamps];
  const labels = Array.from({ length: LABELS }, (_, i) => ({
    text: stamps[i % stamps.length],
    angle: Math.random() * Math.PI * 2,
    z: (i / LABELS) * FAR,
    radius: 0.62 + Math.random() * 0.75,
  }));

  const start = performance.now();
  const frame = (t) => {
    if (canvas.clientWidth && (w !== window.innerWidth || h !== window.innerHeight)) fit();
    const k = calm ? 0.35 : Math.min((t - start) / FALL_MS, 1);
    // 처음엔 천천히, 끝으로 갈수록 빨라진다
    const travel = calm ? 0 : 3 * k + 46 * k ** 3.2;
    const spin = calm ? 0 : 0.4 * k + 5 * k ** 3;
    const unit = Math.hypot(w, h) * 0.42;

    g.globalAlpha = 1;
    g.fillStyle = colors.bg;
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2);

    for (let i = 0; i < RINGS; i++) {
      const gap = FAR / RINGS;
      const z = ((((i * gap - travel) % FAR) + FAR) % FAR) + 0.12;
      const r = unit / z;
      if (r > unit * 6) continue;
      const fade = Math.min(1, (1 - z / FAR) * 1.3) * Math.min(1, z * 1.6);
      g.save();
      g.rotate(spin * (1 + 1.4 / z) * (i % 2 ? 1 : -0.6) + i * 0.37);
      g.globalAlpha = fade * 0.85;
      g.strokeStyle = z > FAR * 0.45 ? colors.far : colors.near;
      g.lineWidth = Math.max(0.6, Math.min(3, 1.4 / z));
      // 눈금 60칸을 한 번에 긋는다. 5칸마다 길게 (시계판)
      g.beginPath();
      for (let m = 0; m < 60; m++) {
        const a = (m / 60) * Math.PI * 2;
        const inner = r * (m % 5 ? 0.965 : 0.9);
        g.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.stroke();
      g.restore();
    }

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const s of labels) {
      const z = (((s.z - travel) % FAR) + FAR) % FAR + 0.15;
      const size = 15 / z;
      if (size < 3 || size > 90) continue;
      const a = s.angle + spin * (0.8 + 1.6 / z);
      const r = (unit * s.radius) / z;
      g.save();
      g.translate(Math.cos(a) * r, Math.sin(a) * r);
      g.rotate(a + Math.PI / 2);
      g.globalAlpha = Math.min(1, (1 - z / FAR) * 1.2) * Math.min(1, z * 1.4) * 0.9;
      g.fillStyle = z < 1.6 ? colors.ghost : colors.near;
      g.font = `${size}px ${font}`;
      g.fillText(s.text, 0, 0);
      g.restore();
    }

    // 소실점: 아무것도 없는 구멍
    const hole = g.createRadialGradient(0, 0, 0, 0, 0, unit * 0.36);
    hole.addColorStop(0, colors.bg);
    hole.addColorStop(0.45, colors.bg);
    hole.addColorStop(1, 'transparent');
    g.globalAlpha = 1;
    g.fillStyle = hole;
    g.fillRect(-unit, -unit, unit * 2, unit * 2);
    g.restore();

    // 가운데 시계: 미친 듯이 돌다가 끝에 NULL
    const sec = Math.floor(k ** 4 * 359_999);
    clock.textContent = k > 0.86 || calm ? 'NULL' : `${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`;
    clock.classList.toggle('is-null', clock.textContent === 'NULL');

    if (!calm) onFrame(requestAnimationFrame(frame));
  };
  return requestAnimationFrame(frame);
}
