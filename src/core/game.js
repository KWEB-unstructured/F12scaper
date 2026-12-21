// 단계 진행 규칙: 정답 확인, 힌트·감점, 단계 전환. UI는 여기 함수만 부르고 규칙은 직접 계산하지 않는다.

import { normalize } from './hash.js';
import { saveProgress } from './state.js';
import { checkAnswer, recordWrong, WRONG_BEFORE_HINT_SUGGEST } from './answer.js';
import { HINT_PENALTY_MIN, HINTS_PER_STAGE, penaltyMsFromHints, countHints } from './rules.js';
import { requestHintText } from './api.js';
import { STAGES } from '../stages/index.js';

// 정답 확인·오답 집계는 answer.js 로 옮겼다. 기존 import 경로를 유지하려고 다시 내보낸다.
export { HINT_PENALTY_MIN, HINTS_PER_STAGE, checkAnswer, recordWrong, WRONG_BEFORE_HINT_SUGGEST };

export const TOTAL_STAGES = STAGES.length;

/** @param {import('./state.js').Progress} p */
export function currentStage(p) {
  return STAGES[p.stage - 1] ?? null;
}

/** 진행률 (0~100). 푼 단계 수 기준. 화면 라벨은 content/characters.js 의 PROGRESS_LABEL */
export function recoveryPercent(p) {
  return Math.round(((p.stage - 1) / TOTAL_STAGES) * 100);
}

/**
 * 다음 힌트를 서버에서 받아 온다. 이미 다 썼으면 null. 못 받으면 에러를 던지고 감점하지 않는다.
 * @returns {Promise<string | null>}
 */
export async function useHint(p) {
  const id = p.stage; // 기다리는 사이 단계가 넘어가도 요청한 단계에 적는다
  const used = p.hints[id] ?? 0;
  if (!currentStage(p) || used >= HINTS_PER_STAGE) return null;
  const { text } = await requestHintText({ sessionId: p.sessionId, stage: id, index: used });
  p.hints[id] = used + 1;
  rememberHint(p, id, used, text);
  return text;
}

function rememberHint(p, id, index, text) {
  p.hintTexts ??= {};
  (p.hintTexts[id] ??= [])[index] = text;
  saveProgress(p);
}

/** 연 힌트인데 문구가 없으면(문구를 저장하기 전에 시작한 판) 다시 받아 온다. 감점은 늘지 않는다 */
export async function restoreHints(p, id = p.stage) {
  for (let i = 0; i < Math.min(p.hints[id] ?? 0, HINTS_PER_STAGE); i++) {
    if (p.hintTexts?.[id]?.[i]) continue;
    const { text } = await requestHintText({ sessionId: p.sessionId, stage: id, index: i });
    rememberHint(p, id, i, text);
  }
  return openedHints(p, id);
}

/** 이미 연 힌트 문구들 (기본: 현재 단계) */
export function openedHints(p, id = p.stage) {
  return (p.hintTexts?.[id] ?? []).filter(Boolean);
}

export function totalHintsUsed(p) {
  return countHints(p.hints);
}

/** 힌트 패널티 합계 (ms). 서버도 같은 규칙(core/rules.js)으로 다시 계산한다. */
export function penaltyMs(p) {
  return penaltyMsFromHints(p.hints);
}

/** 현재 단계를 통과 처리하고 다음 단계로 넘긴다. */
export function completeStage(p, fragment) {
  p.fragments[p.stage] = normalize(fragment);
  p.stageTimes[p.stage] = Date.now() - p.stageEnteredAt;
  p.stage += 1;
  p.stageEnteredAt = Date.now();
  saveProgress(p);
}

export function isFinished(p) {
  return p.stage > TOTAL_STAGES;
}
