// 담당: 정씨 · 효과음 (파일 없이 Web Audio 로 그 자리에서 만든다)
// 쓰는 법: import { sfx } from '../ui/sound.js';  sfx('click');
//   오래 가는 소리(빨려 들기)는 멈춤 함수를 돌려준다: const stop = sfx('suck'); … stop();
// 브라우저는 사용자가 한 번 누르기 전에는 소리를 막는다. 그래서 첫 클릭·키 입력 때 오디오를 깨운다.
// 소리 켬/끔은 localStorage 에 따로 저장한다 (진행 저장 state.js 와 섞지 않는다). 기본은 켬.

const MUTE_KEY = 'f12-sound-muted';
/** 전체 음량 (0~1). 개발자 도구를 보며 오래 머무는 게임이라 작게 */
const MASTER = 0.35;

/** @type {AudioContext | null} */
let ctx = null;
/** @type {GainNode | null} */
let master = null;
let muted = false;
try {
  muted = localStorage.getItem(MUTE_KEY) === '1';
} catch {
  /* 저장이 막힌 브라우저: 켜진 채로 시작한다 (여기서 멈추면 게임 전체가 안 뜬다) */
}
/** @type {AudioBuffer | null} */
let noiseBuf = null;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER;
    master.connect(ctx.destination);
    // 2초짜리 흰 잡음 (지직거림·쉭 소리의 재료)
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().then(fireReady);
  else fireReady();
  return ctx;
}

/** 오디오가 깨어나면(첫 클릭 등) 부를 함수들. 배경음악(ui/music.js)이 막혀 있던 음악을 이때 튼다 */
const readyFns = new Set();
let readyFired = false;
function fireReady() {
  if (readyFired || ctx?.state !== 'running') return;
  readyFired = true;
  readyFns.forEach((fn) => fn());
}
/** @param {() => void} fn */
export function onAudioReady(fn) {
  readyFns.add(fn);
  if (readyFired) fn();
}

/**
 * 배경음악이 쓰는 재료 (오디오가 깨어 있을 때만). 소리 끔은 master 에서 처리되므로 음악 쪽은 신경 쓰지 않는다.
 * @returns {{ c: AudioContext, out: GainNode, noise: AudioBuffer } | null}
 */
export function audioParts() {
  if (!ctx || ctx.state !== 'running' || !master || !noiseBuf) return null;
  return { c: ctx, out: master, noise: noiseBuf };
}

// 첫 사용자 입력에서 오디오를 깨운다 (새로고침으로 프롤로그 중간에 들어온 경우도 포함)
const wake = () => {
  audio();
  window.removeEventListener('pointerdown', wake, true);
  window.removeEventListener('keydown', wake, true);
};
window.addEventListener('pointerdown', wake, true);
window.addEventListener('keydown', wake, true);

// 화면 어디를 클릭하든 작은 클릭음 (마우스 왼쪽 버튼만. 키보드 Enter 로 누른 버튼은 소리 없음)
window.addEventListener(
  'pointerdown',
  (e) => {
    if (e.button === 0) sfx('click');
  },
  true,
);

export const isMuted = () => muted;
/** 지금 바로 소리를 낼 수 있는지 (오디오가 깨어 있고 꺼져 있지 않음) */
export const canPlay = () => !muted && ctx?.state === 'running';

/** 소리 켬/끔 아이콘 (스피커 + 음파 / 스피커 + X). 고정 마크업이라 innerHTML 로 넣어도 된다 */
const SPEAKER = '<path d="M4 9h3l5-4v14l-5-4H4z" fill="currentColor" stroke="none"/>';
/** @param {boolean} off */
export const soundIcon = (off) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">${SPEAKER}${
    off ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M15.5 9.5a3.5 3.5 0 0 1 0 5"/><path d="M18 7a7 7 0 0 1 0 10"/>'
  }</svg>`;

/** @param {boolean} value */
export function setMuted(value) {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    /* 이번 접속 동안만 유지 */
  }
  if (master && ctx) master.gain.setTargetAtTime(value ? 0 : MASTER, ctx.currentTime, 0.05);
}

// ───────── 재료 ─────────

/** 짧은 음 하나. type: 파형, f0→f1: 높이 변화, dur: 길이(초), vol: 크기 */
function tone(c, { type = 'sine', f0, f1 = f0, dur, vol = 0.5, at = 0 }) {
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
  return osc;
}

/** 잡음 한 토막. band: 거르는 주파수(Hz), q: 좁을수록 "쉭"이 아니라 "칙" */
function noise(c, { dur, vol = 0.4, band = 2000, q = 0.8, at = 0 }) {
  const t = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = band;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random());
  src.stop(t + dur + 0.05);
  return src;
}

/** 지직거림: 잡음 토막을 불규칙하게 여러 번 (화면 깨짐·크롤러 경고) */
function crackle(c, { dur, vol = 0.35, density = 30, at = 0 }) {
  const n = Math.round(dur * density);
  for (let i = 0; i < n; i++) {
    noise(c, { at: at + Math.random() * dur, dur: 0.01 + Math.random() * 0.05, vol: vol * (0.4 + Math.random() * 0.6), band: 800 + Math.random() * 5000, q: 1.5 });
  }
}

// ───────── 효과음 목록 ─────────

const SOUNDS = {
  /**
   * 클릭할 때마다 (화면 어디든). 마우스 버튼 "딸깍": 높은 잡음을 아주 짧게(몇 ms) + 낮은 "톡" 한 번.
   * 음 높이가 미끄러지지 않게 해서 "뿅" 같은 전자음이 아니라 기계 소리로 들리게 한다.
   */
  click: (c) => {
    noise(c, { dur: 0.012, vol: 0.22, band: 4200, q: 0.7 });
    tone(c, { type: 'sine', f0: 170, dur: 0.025, vol: 0.06 });
  },
  /** 로그인 성공: 도서관 PC 가 받아 주는 두 음 */
  login: (c) => {
    tone(c, { type: 'sine', f0: 660, dur: 0.12, vol: 0.25 });
    tone(c, { type: 'sine', f0: 990, dur: 0.22, vol: 0.25, at: 0.1 });
  },
  /** 키보드 한 번 (검색창에 글자가 찍힐 때) */
  key: (c) => noise(c, { dur: 0.03, vol: 0.18 + Math.random() * 0.08, band: 2500 + Math.random() * 1500, q: 2 }),
  /** 모니터 줌인: 낮게 미끄러지는 소리 */
  zoom: (c) => {
    tone(c, { type: 'sine', f0: 90, f1: 180, dur: 1.4, vol: 0.18 });
    noise(c, { dur: 1.4, vol: 0.05, band: 600, q: 0.5 });
  },
  /**
   * 도서관 PC 팬이 도는 소리 (프롤로그 도서관 장면 내내, 반복). 멈춤 함수를 돌려준다.
   *   바람 소리(낮게 거른 잡음) + 팬 날개 "위잉"(좁은 대역 잡음이 천천히 출렁임) + 모터 웅웅(낮은 음)
   * @returns {(fadeSec?: number) => void} 멈춤 (fadeSec 동안 서서히 줄인다)
   */
  fan: (c) => {
    const t = c.currentTime;
    const out = c.createGain();
    out.gain.setValueAtTime(0.0001, t);
    // 은은하게: 대사 뒤에서 희미하게 깔리는 정도
    out.gain.exponentialRampToValueAtTime(0.3, t + 1.5);
    out.connect(master);
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    // 바람
    const air = c.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = 900;
    const airG = c.createGain();
    airG.gain.value = 0.22;
    src.connect(air).connect(airG).connect(out);
    // 날개 위잉: 대역 중심이 천천히 오르내린다
    const whir = c.createBiquadFilter();
    whir.type = 'bandpass';
    whir.frequency.value = 1400;
    whir.Q.value = 6;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.35;
    const lfoG = c.createGain();
    lfoG.gain.value = 180;
    lfo.connect(lfoG).connect(whir.frequency);
    const whirG = c.createGain();
    whirG.gain.value = 0.18;
    src.connect(whir).connect(whirG).connect(out);
    // 모터 웅웅
    const hum = c.createOscillator();
    hum.type = 'triangle';
    hum.frequency.value = 118;
    const humG = c.createGain();
    humG.gain.value = 0.05;
    hum.connect(humG).connect(out);
    src.start(t);
    lfo.start(t);
    hum.start(t);
    let stopped = false;
    return (fadeSec = 0.3) => {
      if (stopped) return;
      stopped = true;
      const now = c.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value || 0.0001, now);
      out.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
      for (const node of [src, lfo, hum]) node.stop(now + fadeSec + 0.05);
    };
  },
  /** 브라우저 창이 뜸 */
  open: (c) => tone(c, { type: 'sine', f0: 520, f1: 780, dur: 0.12, vol: 0.15 }),
  /** 콘솔 새 메시지 알림 */
  ping: (c) => tone(c, { type: 'triangle', f0: 1320, dur: 0.18, vol: 0.14 }),
  /** 크롤러 경고 (뒤로 가기 막힘, 도망칠 수 없음) */
  warn: (c) => {
    tone(c, { type: 'sawtooth', f0: 220, f1: 140, dur: 0.25, vol: 0.12 });
    crackle(c, { dur: 0.3, vol: 0.25 });
  },
  /**
   * 오답: "삐-" 한 번 (크롤러 댓글이 달릴 때). 높이가 살짝 다른 두 음을 겹쳐 웅웅 떨리는 차가운 경보음.
   */
  wrong: (c) => {
    const t = c.currentTime;
    const dur = 0.5;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.023, t + 0.012);
    g.gain.setValueAtTime(0.023, t + dur - 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g).connect(master);
    for (const f of [988, 1046]) {
      const osc = c.createOscillator();
      osc.type = 'square';
      osc.frequency.value = f;
      osc.connect(lp);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
    crackle(c, { dur: 0.4, vol: 0.03, density: 18, at: 0.05 });
  },
  /**
   * 정답: 오케스트라 히트 "빠-밤!". 현악기·금관을 한꺼번에 짧게 끊어 치는 소리 + 밑에 큰북 "두-둥".
   *   첫 타(시♭ 화음)는 짧게, 둘째 타(도 화음)는 크고 조금 길게 울리다 끊긴다. 음은 올라가거나 부풀지 않는다.
   */
  grant: (c) => {
    /** 화음 한 번 끊어 치기. notes: 주파수들, hold: 울리는 길이(초) */
    const stab = (at, notes, vol, hold) => {
      const t = c.currentTime + at;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2800;
      lp.Q.value = 0.7;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + hold);
      lp.connect(g).connect(master);
      for (const f of notes) {
        for (const [type, d] of [['sawtooth', -7], ['sawtooth', 7], ['square', 0]]) {
          const osc = c.createOscillator();
          osc.type = type;
          osc.frequency.value = f;
          osc.detune.value = d;
          osc.connect(lp);
          osc.start(t);
          osc.stop(t + hold + 0.05);
        }
      }
      // 치는 순간의 거친 소리 (활·숨이 부딪는 느낌)
      noise(c, { dur: 0.05, vol: vol * 2, band: 2500, q: 0.6, at });
    };
    /** 큰북 */
    const boom = (at, f0, vol, dur) => {
      tone(c, { type: 'sine', f0, f1: f0 * 0.5, dur, vol, at });
      noise(c, { dur: 0.08, vol: vol * 0.7, band: 180, q: 0.7, at });
    };
    stab(0, [116.5, 174.6, 233.1, 293.7, 349.2], 0.05, 0.28);
    boom(0, 90, 0.5, 0.5);
    stab(0.2, [130.8, 196, 261.6, 329.6, 392, 523.3], 0.06, 1.1);
    boom(0.2, 65, 0.8, 1.4);
    // 둘째 타에 심벌처럼 번지는 높은 잡음
    noise(c, { dur: 1.2, vol: 0.06, band: 7000, q: 0.5, at: 0.2 });
  },
  /** 인증 키 조각 칸이 채워짐: 맑은 "띵" */
  piece: (c) => {
    tone(c, { type: 'sine', f0: 1568, dur: 0.3, vol: 0.06 });
    tone(c, { type: 'sine', f0: 2349, dur: 0.2, vol: 0.02, at: 0.02 });
  },
  /** 크롤러가 화면을 되돌림: 테이프 되감기처럼 빠르게 내려가는 소리 + 지직 (stage.js 의 REVERT_GLITCH_MS 동안) */
  rewind: (c) => {
    tone(c, { type: 'sawtooth', f0: 1200, f1: 120, dur: 0.6, vol: 0.08 });
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2;
    f.frequency.setValueAtTime(5000, t);
    f.frequency.exponentialRampToValueAtTime(300, t + 0.6);
    const g = c.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    src.connect(f).connect(g).connect(master);
    src.start(t);
    src.stop(t + 0.7);
    crackle(c, { dur: 0.6, vol: 0.2, density: 25 });
  },
  /* 8단계 무너진 블로그 (screens/stage.js wreckBlog): 세 번에 걸쳐 무너진다 */
  /** ① 이미지 깨짐: 짧은 "틱" + 화면 흔들림에 맞춘 지지직 */
  wreckImg: (c) => {
    tone(c, { type: 'square', f0: 2200, dur: 0.025, vol: 0.06 });
    noise(c, { dur: 0.03, vol: 0.15, band: 3500, q: 2 });
    crackle(c, { dur: 0.45, vol: 0.25, density: 45 });
  },
  /** ② 서버 죽음(DB 오류): 낮게 "뚝" + 지지직 */
  wreckDb: (c) => {
    tone(c, { type: 'sine', f0: 130, f1: 45, dur: 0.25, vol: 0.3 });
    noise(c, { dur: 0.06, vol: 0.2, band: 600, q: 0.7 });
    crackle(c, { dur: 0.45, vol: 0.25, density: 45 });
  },
  /** ③ 한글 깨짐: 글자가 깨지는 지직지직 */
  wreckText: (c) => {
    crackle(c, { dur: 0.5, vol: 0.3, density: 50 });
    for (let k = 0; k < 4; k++) tone(c, { type: 'square', f0: 600 + Math.random() * 1400, dur: 0.03, vol: 0.04, at: k * 0.11 });
  },
  /** 이야기 장면이 시작될 때: 화면이 어두워지며 낮게 "둥" 한 번 (부풀지 않고 바로 사라진다) */
  scene: (c) => {
    tone(c, { type: 'sine', f0: 110, f1: 70, dur: 0.7, vol: 0.14 });
    noise(c, { dur: 0.5, vol: 0.03, band: 400, q: 0.6 });
  },
  /** 로그 한 줄이 찍힘 (개발자·일반 줄): 단말기 "틱틱" */
  logLine: (c) => {
    [0, 0.035, 0.07].forEach((at) => tone(c, { type: 'square', f0: 1800 + Math.random() * 400, dur: 0.018, vol: 0.025, at }));
  },
  /** 크롤러 로그 한 줄: 신호가 깨지는 거친 지직 (잡음 폭발 + 촘촘한 지직 + 끊기는 전기음) + 낮은 경고음 */
  logCrawler: (c) => {
    // 처음에 확 터지는 잡음
    noise(c, { dur: 0.08, vol: 0.45, band: 2500, q: 0.4 });
    // 길고 촘촘한 지직
    crackle(c, { dur: 0.55, vol: 0.4, density: 70 });
    // 전기가 끊겼다 붙었다 하는 "지-지-직" (낮은 사각파를 잘게 끊어서)
    for (let k = 0; k < 6; k++) {
      tone(c, { type: 'square', f0: 90 + Math.random() * 60, dur: 0.03 + Math.random() * 0.04, vol: 0.1, at: k * 0.07 + Math.random() * 0.03 });
    }
    tone(c, { type: 'sawtooth', f0: 160, dur: 0.3, vol: 0.06 });
  },
  /**
   * 끊기는 크롤러 줄의 글자 하나 (결말 "종료 거부 · 종료 거부 · 종"). level: 0→1 진행도.
   * 뒤로 갈수록 크고 거칠어진다.
   */
  cutTick: (c, { level = 0 } = {}) => {
    noise(c, { dur: 0.025 + level * 0.03, vol: 0.12 + level * 0.3, band: 1500 + Math.random() * 3500, q: 1 });
    tone(c, { type: 'square', f0: 140 + Math.random() * 120 + level * 200, dur: 0.03, vol: 0.04 + level * 0.06 });
  },
  /** 끊기는 줄의 마지막 글자: 가장 큰 "칙!" 한 번 뒤 여운 없이 뚝 (그다음은 정적) */
  cutEnd: (c) => {
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const g = c.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.setValueAtTime(0.55, t + 0.07);
    g.gain.linearRampToValueAtTime(0, t + 0.075);
    src.connect(g).connect(master);
    src.start(t);
    src.stop(t + 0.1);
    tone(c, { type: 'square', f0: 420, dur: 0.07, vol: 0.12 });
  },
  /**
   * 클리어 화면: 영수증이 출력됨. 감열 영수증 프린터처럼 "지지지직" 끊어 도는 모터 소리(약 1.3초)
   * 뒤에 종이를 뜯는 "찍". 박자는 base.css 의 .receipt.is-printing (26줄 × 0.05초, 1.45초에 뜯기) 과 맞춘다.
   */
  print: (c) => {
    const lines = 26;
    for (let k = 0; k < lines; k++) {
      const at = k * 0.05;
      noise(c, { dur: 0.035, vol: 0.09, band: 3200, q: 2.5, at });
      tone(c, { type: 'square', f0: 210, dur: 0.03, vol: 0.02, at });
    }
    // 찍: 위에서 아래로 훑는 거친 잡음
    const t = c.currentTime + lines * 0.05 + 0.15;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1;
    f.frequency.setValueAtTime(5000, t);
    f.frequency.exponentialRampToValueAtTime(1200, t + 0.16);
    const g = c.createGain();
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    src.connect(f).connect(g).connect(master);
    src.start(t);
    src.stop(t + 0.2);
  },
  /** 기록 공유: 클립보드에 복사됨 "띠링" */
  copied: (c) => {
    tone(c, { type: 'sine', f0: 1175, dur: 0.12, vol: 0.08 });
    tone(c, { type: 'sine', f0: 1568, dur: 0.2, vol: 0.08, at: 0.08 });
  },
  /** 의견 보내기 완료 */
  sent: (c) => {
    tone(c, { type: 'sine', f0: 784, dur: 0.14, vol: 0.1 });
    tone(c, { type: 'sine', f0: 1047, dur: 0.25, vol: 0.1, at: 0.1 });
  },
  /** 모형 화면(관리 프로그램 · 결말 모니터)이 켜짐: 브라운관이 켜지는 "틱—잉" */
  screenOn: (c) => {
    noise(c, { dur: 0.02, vol: 0.2, band: 2000, q: 1 });
    tone(c, { type: 'sine', f0: 15000, dur: 0.4, vol: 0.015 });
    tone(c, { type: 'sine', f0: 220, f1: 330, dur: 0.15, vol: 0.06 });
  },
  /** 개발자 정체가 드러나는 순간: 깊고 어두운 "둥—" + 불안하게 어긋난 두 음이 길게 남는다 */
  reveal: (c) => {
    tone(c, { type: 'sine', f0: 70, f1: 35, dur: 1.8, vol: 0.5 });
    noise(c, { dur: 0.1, vol: 0.35, band: 200, q: 0.7 });
    tone(c, { type: 'triangle', f0: 233, dur: 2.2, vol: 0.05, at: 0.05 });
    tone(c, { type: 'triangle', f0: 247, dur: 2.2, vol: 0.05, at: 0.05 });
  },
  /**
   * 서버가 꺼짐 (결말). 콘솔 창이 브라운관처럼 접히는 연출(interlude.css il-crt-off, 1.1초)에 박자를 맞춘다.
   *   0초     전기가 튀며 "지이잉" 하고 거칠게 떨리는 전기음 + 지직 (화면이 위아래로 접혀 듦)
   *   0.5초   화면이 가로 한 줄로 번쩍: 날카로운 "칭!"
   *   0.88초  한 점으로 사라지는 순간 "팟!" + 묵직한 "쿵"
   *   그 뒤   정적 속에 귀가 "삐—" 하고 먹먹하게 울리다 사라진다
   */
  shutdown: (c) => {
    const t = c.currentTime;
    // 0초: 지이잉 (낮은 사각파 두 개를 어긋나게 겹치고 잘게 끊어 전기가 튀는 느낌)
    const buzz = c.createGain();
    buzz.gain.setValueAtTime(0.0001, t);
    for (let k = 0; k * 0.025 < 0.5; k++) buzz.gain.setValueAtTime(0.05 + Math.random() * 0.07, t + k * 0.025);
    buzz.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);
    const bl = c.createBiquadFilter();
    bl.type = 'lowpass';
    bl.frequency.value = 3500;
    bl.connect(buzz).connect(master);
    for (const f of [100, 151]) {
      const osc = c.createOscillator();
      osc.type = 'square';
      osc.frequency.value = f;
      osc.connect(bl);
      osc.start(t);
      osc.stop(t + 0.55);
    }
    crackle(c, { dur: 0.5, vol: 0.4, density: 70 });
    noise(c, { dur: 0.08, vol: 0.4, band: 3000, q: 0.5 });
    // 0.5초: 칭!
    noise(c, { dur: 0.05, vol: 0.35, band: 6000, q: 1, at: 0.5 });
    tone(c, { type: 'sine', f0: 3200, dur: 0.35, vol: 0.06, at: 0.5 });
    tone(c, { type: 'triangle', f0: 1600, dur: 0.25, vol: 0.05, at: 0.5 });
    // 0.88초: 팟! + 쿵
    noise(c, { dur: 0.06, vol: 0.6, band: 2500, q: 0.4, at: 0.88 });
    tone(c, { type: 'sine', f0: 85, f1: 32, dur: 1.4, vol: 0.9, at: 0.88 });
    noise(c, { dur: 0.15, vol: 0.5, band: 160, q: 0.7, at: 0.88 });
    // 그 뒤: 귀 울림
    const ring = c.createOscillator();
    ring.type = 'sine';
    ring.frequency.value = 4200;
    const rg = c.createGain();
    rg.gain.setValueAtTime(0.0001, t + 1.0);
    rg.gain.exponentialRampToValueAtTime(0.012, t + 1.3);
    rg.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    ring.connect(rg).connect(master);
    ring.start(t + 1.0);
    ring.stop(t + 4.6);
  },
  /**
   * 결말: 도서관에서 깨어남. 정적 뒤로 에어컨 같은 공기 소리가 천천히 돌아오고,
   * 따뜻한 화음이 한 번 부드럽게 울린다 (안도감). 크게 울리지 않고 작게 남는다.
   */
  wake: (c) => {
    const t = c.currentTime;
    // 공기 소리 (낮게 거른 잡음이 천천히 들어왔다 사라짐)
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05, t + 2.5);
    g.gain.linearRampToValueAtTime(0.0001, t + 7);
    src.connect(lp).connect(g).connect(master);
    src.start(t);
    src.stop(t + 7.1);
    // 따뜻한 화음 (레 · 파# · 라 · 도#): 천천히 들어와서 길게 사라진다
    [146.8, 185, 220, 277.2, 370].forEach((f, k) => {
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const og = c.createGain();
      const at = t + 0.6 + k * 0.12;
      og.gain.setValueAtTime(0.0001, at);
      og.gain.linearRampToValueAtTime(0.035, at + 0.8);
      og.gain.exponentialRampToValueAtTime(0.0001, at + 4.5);
      osc.connect(og).connect(master);
      osc.start(at);
      osc.stop(at + 4.6);
    });
  },
  /** F12 를 누른 순간: 하얗게 번쩍 + 전기 튀는 소리 + 화면 깨지는 지직거림 */
  zap: (c) => {
    noise(c, { dur: 0.18, vol: 0.7, band: 3000, q: 0.4 });
    tone(c, { type: 'square', f0: 60, f1: 45, dur: 0.6, vol: 0.18 });
    crackle(c, { dur: 1.4, vol: 0.35, density: 40, at: 0.1 });
  },
  /**
   * 화면 속으로 빨려 듦 (prologue 의 SUCK_MS 동안): 지직거리는 잡음이 점점 높고 커지다가 뚝 끊긴다.
   * 멈춤 함수를 돌려준다. 독백이 끊기는 순간에 불러서 소리도 같이 끊는다.
   * @returns {() => void}
   */
  suck: (c, { dur = 2.4 } = {}) => {
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(250, t);
    f.frequency.exponentialRampToValueAtTime(6000, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.02, t);
    g.gain.exponentialRampToValueAtTime(0.6, t + dur);
    // 낮은 웅웅이 함께 올라간다 (빨려 드는 속도감)
    const hum = c.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(45, t);
    hum.frequency.exponentialRampToValueAtTime(320, t + dur);
    const hg = c.createGain();
    hg.gain.setValueAtTime(0.02, t);
    hg.gain.exponentialRampToValueAtTime(0.16, t + dur);
    src.connect(f).connect(g).connect(master);
    hum.connect(hg).connect(master);
    src.start(t);
    hum.start(t);
    crackle(c, { dur, vol: 0.3, density: 25 });
    let stopped = false;
    return () => {
      if (stopped) return;
      stopped = true;
      const now = c.currentTime;
      // 뚝: 아주 짧게 줄이고 멈춘다 (딸깍 소리가 나지 않게 10ms)
      g.gain.cancelScheduledValues(now);
      hg.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(0, now, 0.01);
      hg.gain.setTargetAtTime(0, now, 0.01);
      src.stop(now + 0.08);
      hum.stop(now + 0.08);
    };
  },
};

/**
 * 효과음 재생. 소리를 낼 수 없으면(꺼짐·오디오 미지원·아직 입력 없음) 조용히 넘어간다.
 * @param {keyof typeof SOUNDS} name
 * @param {object} [opts]
 * @returns {() => void} 멈춤 함수 (오래 가는 소리만 실제로 멈춘다)
 */
export function sfx(name, opts) {
  const c = audio();
  if (!c || muted || c.state !== 'running') return () => {};
  const out = SOUNDS[name]?.(c, opts);
  return typeof out === 'function' ? out : () => {};
}
