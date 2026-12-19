// 담당: 정씨 · 배경음악 (파일 없이 Web Audio 로 만드는 은은한 분위기 소리)
// 쓰는 법: import { setMusic, duckMusic } from '../ui/music.js';
//   setMusic('calm')  장면에 맞는 분위기로 바꾼다 (앞 분위기와 2초 동안 겹쳐 바뀜). setMusic(null) 은 끔
//   duckMusic(true)   이야기 장면 동안 음악을 낮춘다. false 로 되돌린다
// 효과음보다 훨씬 작게 깐다. 소리 켬/끔은 ui/sound.js 의 버튼 하나로 효과음과 같이 꺼진다.
// 나중에 음악 파일을 구하면 MOODS 의 한 항목을 <audio> 반복 재생으로 바꾸면 된다 (부르는 쪽은 그대로).
import { audioParts, onAudioReady } from './sound.js';

/** 음악 전체 크기 (효과음 master 에 곱해진다) */
const MUSIC_VOL = 0.5;
/** 이야기 장면 동안 낮출 비율 */
const DUCK = 0.35;
const FADE_SEC = 2;

/** @typedef {'title' | 'calm' | 'dark' | 'broken' | 'warm'} Mood */

/** @type {Mood | null} 지금 틀어야 하는 분위기 (오디오가 아직 막혀 있으면 깨어날 때 튼다) */
let wanted = null;
/** @type {Mood | null} */
let playing = null;
/** @type {(() => void) | null} 지금 분위기를 멈추는 함수 */
let stopCurrent = null;
/** @type {GainNode | null} */
let bus = null;
let ducked = false;

function getBus(c, out) {
  if (!bus) {
    bus = c.createGain();
    bus.gain.value = ducked ? MUSIC_VOL * DUCK : MUSIC_VOL;
    bus.connect(out);
  }
  return bus;
}

/** @param {Mood | null} mood */
export function setMusic(mood) {
  wanted = mood;
  apply();
}

/** 지금 실제로 울리고 있는 분위기 (확인용) */
export const currentMusic = () => playing;

/** @param {boolean} on */
export function duckMusic(on) {
  ducked = on;
  const parts = audioParts();
  if (!parts || !bus) return;
  bus.gain.setTargetAtTime(on ? MUSIC_VOL * DUCK : MUSIC_VOL, parts.c.currentTime, 0.4);
}

function apply() {
  if (wanted === playing) return;
  const parts = audioParts();
  if (!parts) return; // 오디오가 깨어나면 onAudioReady 에서 다시 부른다
  stopCurrent?.();
  stopCurrent = null;
  playing = wanted;
  if (!wanted) return;
  const { c, out, noise } = parts;
  stopCurrent = MOODS[wanted]({ c, bus: getBus(c, out), noise });
}
onAudioReady(apply);

// ───────── 재료 ─────────

/**
 * 한 분위기의 출력 (천천히 커지고, 멈출 때 천천히 사라진다) + 그 안에서 쓴 타이머 정리
 * @returns {{ out: GainNode, later: (fn: () => void, ms: number) => void, stop: () => void }}
 */
function layer(c, bus) {
  const out = c.createGain();
  out.gain.setValueAtTime(0.0001, c.currentTime);
  out.gain.exponentialRampToValueAtTime(1, c.currentTime + FADE_SEC);
  out.connect(bus);
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };
  const stop = () => {
    timers.forEach(clearTimeout);
    const now = c.currentTime;
    out.gain.cancelScheduledValues(now);
    out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), now);
    out.gain.exponentialRampToValueAtTime(0.0001, now + FADE_SEC);
    setTimeout(() => out.disconnect(), FADE_SEC * 1000 + 200);
  };
  return { out, later, stop };
}

/** 계속 울리는 음 (멈출 때까지). 살짝 어긋난 음을 겹쳐 웅웅 떨리게 */
function drone(c, out, { f, type = 'sine', vol, detune = 4 }) {
  const g = c.createGain();
  g.gain.value = vol;
  g.connect(out);
  const oscs = [-detune, detune].map((d) => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = d;
    o.connect(g);
    o.start();
    return o;
  });
  return () => oscs.forEach((o) => o.stop());
}

/** 낮게 거른 잡음 (공기 · 방 울림) */
function air(c, out, noise, { cutoff = 400, vol = 0.04 } = {}) {
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = cutoff;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(out);
  src.start();
  return () => src.stop();
}

/** 화음 하나를 천천히 켰다가(attack) 유지하고 천천히 끈다. 다음 화음과 겹쳐 자연스럽게 바뀐다 */
function chord(c, out, notes, { at = 0, hold, attack = 2.5, release = 3, vol = 0.03, type = 'triangle', cutoff = 900 }) {
  const t = c.currentTime + at;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cutoff;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.setValueAtTime(vol, t + attack + hold);
  g.gain.linearRampToValueAtTime(0.0001, t + attack + hold + release);
  lp.connect(g).connect(out);
  for (const f of notes) {
    for (const d of [-5, 5]) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = d;
      o.connect(lp);
      o.start(t);
      o.stop(t + attack + hold + release + 0.1);
    }
  }
}

/** 짧은 잡음 토막 (형광등 지직 · 전기 튐) */
function zap(c, out, noise, { vol = 0.05, dur = 0.06, band = 3000 } = {}) {
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = band;
  f.Q.value = 1;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random());
  src.stop(t + dur + 0.05);
}

/** 화음 목록을 차례로 돌린다 (한 화음 secs 초, 앞뒤가 겹친다) */
function progression(c, out, later, chords, opts) {
  const secs = opts.secs;
  let k = 0;
  const next = () => {
    chord(c, out, chords[k % chords.length], { ...opts, hold: secs - opts.attack });
    k += 1;
    later(next, secs * 1000);
  };
  next();
}

// 음 이름 → 주파수 (A4 = 440)
const N = {
  A1: 55, B1: 61.7, C2: 65.4, D2: 73.4, E2: 82.4, F2: 87.3, G2: 98,
  A2: 110, Bb2: 116.5, B2: 123.5, C3: 130.8, D3: 146.8, E3: 164.8, F3: 174.6, Fs3: 185, G3: 196,
  A3: 220, Bb3: 233.1, C4: 261.6, Cs4: 277.2, D4: 293.7, E4: 329.6,
};

// ───────── 분위기 목록 ─────────

const MOODS = {
  /** 시작 화면: 어둡고 조용한 저음 웅웅 + 아주 가끔 형광등 지직 */
  title: ({ c, bus, noise }) => {
    const { out, later, stop } = layer(c, bus);
    const stops = [drone(c, out, { f: N.A1, vol: 0.08 }), drone(c, out, { f: N.E2, vol: 0.04 }), air(c, out, noise, { cutoff: 300, vol: 0.05 })];
    const flicker = () => {
      zap(c, out, noise, { vol: 0.04, dur: 0.05 });
      if (Math.random() < 0.6) later(() => zap(c, out, noise, { vol: 0.03, dur: 0.04 }), 90);
      later(flicker, 7000 + Math.random() * 8000);
    };
    later(flicker, 4000);
    return () => {
      stop();
      setTimeout(() => stops.forEach((s) => s()), FADE_SEC * 1000 + 100);
    };
  },

  /** 1~3단계 (반전 전): 낮은 화음이 아주 천천히 바뀐다. 살짝 불안한 정도 (라단조 → 파 → 레단조 → 미단조) */
  calm: ({ c, bus, noise }) => {
    const { out, later, stop } = layer(c, bus);
    const stops = [air(c, out, noise, { cutoff: 350, vol: 0.03 }), drone(c, out, { f: N.A1, vol: 0.035 })];
    progression(c, out, later, [
      [N.A2, N.C3, N.E3],
      [N.F2, N.A2, N.C3, N.E3],
      [N.D3, N.F3, N.A3],
      [N.E2, N.G2, N.B2],
    ], { secs: 10, attack: 3, release: 4, vol: 0.022, cutoff: 800 });
    return () => {
      stop();
      setTimeout(() => stops.forEach((s) => s()), FADE_SEC * 1000 + 100);
    };
  },

  /** 4단계 반전 뒤 ~ 7단계: 더 어둡고 낮은 화음 + 심장 박동 같은 저음 맥박 "두근" */
  dark: ({ c, bus, noise }) => {
    const { out, later, stop } = layer(c, bus);
    const stops = [air(c, out, noise, { cutoff: 250, vol: 0.035 }), drone(c, out, { f: N.A1, vol: 0.05, type: 'triangle' })];
    progression(c, out, later, [
      [N.A2, N.C3, N.E3],
      [N.Bb2, N.D3, N.F3],
      [N.A2, N.C3, N.Fs3],
      [N.G2, N.Bb2, N.D3],
    ], { secs: 9, attack: 2.5, release: 4, vol: 0.022, cutoff: 650 });
    const beat = (at, vol) => {
      const t = c.currentTime + at;
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(62, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.18);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.3);
    };
    const pulse = () => {
      beat(0, 0.14);
      beat(0.22, 0.09);
      later(pulse, 1300);
    };
    pulse();
    return () => {
      stop();
      setTimeout(() => stops.forEach((s) => s()), FADE_SEC * 1000 + 100);
    };
  },

  /** 8단계 (무너진 블로그): 화음 없이 불규칙한 전기 웅웅 + 지직, 가끔 뚝 끊겼다 돌아옴 */
  broken: ({ c, bus, noise }) => {
    const { out, later, stop } = layer(c, bus);
    const humG = c.createGain();
    humG.gain.value = 0.03;
    humG.connect(out);
    const hum = c.createOscillator();
    hum.type = 'square';
    hum.frequency.value = 50;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 400;
    hum.connect(lp).connect(humG);
    hum.start();
    const stops = [() => hum.stop(), air(c, out, noise, { cutoff: 600, vol: 0.03 }), drone(c, out, { f: N.A1 * 0.5 * 1.06, vol: 0.05, detune: 12 })];
    const glitch = () => {
      const now = c.currentTime;
      // 전기가 끊겼다 붙음
      if (Math.random() < 0.4) {
        humG.gain.setValueAtTime(0.0001, now);
        humG.gain.setValueAtTime(0.03 + Math.random() * 0.04, now + 0.08 + Math.random() * 0.3);
      }
      for (let k = 0; k < 1 + Math.floor(Math.random() * 4); k++) later(() => zap(c, out, noise, { vol: 0.03 + Math.random() * 0.05, dur: 0.02 + Math.random() * 0.08, band: 800 + Math.random() * 4000 }), k * 70);
      later(glitch, 1200 + Math.random() * 3000);
    };
    later(glitch, 1500);
    return () => {
      stop();
      setTimeout(() => stops.forEach((s) => s()), FADE_SEC * 1000 + 100);
    };
  },

  /** 클리어 화면: 결말에서 깨어날 때의 따뜻한 화음을 이어서, 아주 작게 (레 · 솔 · 라 · 미 화음이 천천히 오감) */
  warm: ({ c, bus, noise }) => {
    const { out, later, stop } = layer(c, bus);
    const stops = [air(c, out, noise, { cutoff: 450, vol: 0.025 })];
    progression(c, out, later, [
      [N.D3, N.Fs3, N.A3, N.Cs4],
      [N.G2, N.D3, N.Fs3, N.A3],
      [N.A2, N.E3, N.A3, N.Cs4],
      [N.B2, N.D3, N.Fs3, N.A3],
    ], { secs: 11, attack: 3.5, release: 4.5, vol: 0.018, type: 'sine', cutoff: 1400 });
    return () => {
      stop();
      setTimeout(() => stops.forEach((s) => s()), FADE_SEC * 1000 + 100);
    };
  },
};
