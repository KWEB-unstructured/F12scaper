// 진행 저장 (localStorage). 4단계가 쿠키를 퍼즐로 쓰므로 진행 상황은 쿠키에 두지 않는다.
// 모든 데이터는 키 하나(KEY) 아래 JSON 한 덩어리로 저장한다.

import { keepGet, keepSet, keepRemove } from './keep.js';

const KEY = 'f12escape:progress';

/** 저장 형식 버전. Progress 의 구조를 바꾸면 올리고, 옛 데이터는 안전하게 버린다. */
export const SAVE_VERSION = 1;

/**
 * @typedef {Object} Progress
 * @property {number} version            저장 형식 버전 (SAVE_VERSION)
 * @property {string} sessionId          /api/start 가 준 세션 ID
 * @property {string} nickname
 * @property {string} startedAt          서버가 기록한 시작 시각 (ISO)
 * @property {number} stage              현재 단계 (1~8). 8단계 통과 후에는 9
 * @property {number} stageEnteredAt     현재 단계에 들어온 시각 (ms)
 * @property {Record<number, string>} fragments   단계별로 얻은 조각
 * @property {Record<number, number>} hints       단계별 사용한 힌트 수 (0~3)
 * @property {Record<number, string[]>} [hintTexts]  연 힌트 문구 (서버가 내준 것만. 안 연 문구는 브라우저에 없다)
 * @property {Record<number, number>} wrong       단계별 오답 횟수
 * @property {Record<number, number>} stageTimes  단계별 소요 시간 (ms)
 * @property {null | {finalTime: number, rank: number|null}} result  /api/verify 결과
 * @property {boolean} [gameOver]         시간 조작이 드러나 끝난 판 (게임오버 화면만 볼 수 있다)
 */

/** @returns {Progress} */
export function createProgress({ sessionId, nickname, startedAt }) {
  const progress = {
    version: SAVE_VERSION,
    sessionId,
    nickname,
    startedAt,
    stage: 1,
    stageEnteredAt: Date.now(),
    fragments: {},
    hints: {},
    wrong: {},
    stageTimes: {},
    result: null,
  };
  saveProgress(progress);
  return progress;
}

const isRecord = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 저장된 값이 Progress 로 쓸 수 있는 모양인지 확인한다. (값의 범위까지는 보지 않는다) */
function isValidProgress(p) {
  return (
    isRecord(p) &&
    p.version === SAVE_VERSION &&
    typeof p.sessionId === 'string' &&
    typeof p.nickname === 'string' &&
    typeof p.startedAt === 'string' &&
    Number.isInteger(p.stage) &&
    p.stage >= 1 &&
    p.stage <= 9 &&
    Number.isFinite(p.stageEnteredAt) &&
    isRecord(p.fragments) &&
    isRecord(p.hints) &&
    isRecord(p.wrong) &&
    isRecord(p.stageTimes) &&
    (p.result === null || isRecord(p.result))
  );
}

/**
 * 저장된 진행 상황을 읽는다.
 * 지워졌거나 JSON·버전·모양이 틀리면 사본에서 되살리고(core/keep.js), 사본도 없으면 저장분을 지우고 null (= 새로 시작).
 * @returns {Progress | null}
 */
export function loadProgress() {
  return keepGet(KEY, (raw) => {
    const data = JSON.parse(raw);
    if (!isValidProgress(data)) return null;
    // 9(클리어)인데 결과가 없으면 stage 숫자만 고친 것이다. 마지막 단계로 두면 서버가 진짜 단계로 되돌린다 (core/sync.js)
    if (data.stage === 9 && !data.result) data.stage = 8;
    return data;
  });
}

/** @param {Progress} progress */
export function saveProgress(progress) {
  keepSet(KEY, JSON.stringify({ ...progress, version: SAVE_VERSION }));
}

/** "처음부터 다시": 진행 상황과 퍼즐이 건드린 흔적(쿠키 등)을 모두 지운다. */
export function resetProgress() {
  keepRemove(KEY);
  document.cookie = 'role=; max-age=0; path=/';
}

/**
 * 8단계 종료 요청(POST /system/terminate = /api/verify)의 본문 (docs/contracts.md 3절).
 * 조각(fragments)은 보내지 않는다. 최종 키는 플레이어가 조각을 조합한 값이고, 서버가 FINAL_ANSWER 와 비교한다.
 * 8단계 화면은 이 중 기록용 필드(sessionId·hints·stageTimes)만 골라 플레이어의 fetch 본문에 덧붙인다.
 * 정답 필드 이름은 2026-11-24 결정 1 에 따라 answer → key.
 * @param {Progress} p
 * @param {string} key             플레이어가 조합한 최종 키
 * @param {number} [stageId]       지금 푸는 단계. 이 단계의 진행 중 시간도 stageTimes 에 포함한다
 */
export function getVerifyPayload(p, key, stageId = p.stage) {
  return {
    sessionId: p.sessionId,
    key,
    hints: { ...p.hints },
    stageTimes: { ...p.stageTimes, [stageId]: Date.now() - p.stageEnteredAt },
  };
}
