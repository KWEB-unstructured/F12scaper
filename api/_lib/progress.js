// 담당: 김씨 · 클라이언트가 보낸 진행 상황을 서버 기준으로 확인하는 공통 코드 (api/progress.js · api/verify.js)
// 정답은 해시(answer-hashes.js)로만 비교한다 (정답 원문은 서버에도 적지 않는다).
import { hashAnswer } from '../../src/core/hash.js';
import { ANSWER_HASHES } from './answer-hashes.js';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MIN_RANKED_MS = 5 * 60_000; // 이보다 빨리 깬 기록은 랭킹에서 뺀다 (10분 안에 실제로 깰 수 있어서 5분. 근거는 docs/operations.md 4절)
export const SWAP_MS = 5 * 60_000; // 시작한 지 이만큼도 안 된 판이 5단계 이상을 한꺼번에 가져오면 바꿔치기로 본다 (GAME OVER 라서 랭킹 기준과 따로 둔다)

const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;
/** /api/start 가 준 모양이 아니면 플레이어가 고친 값이다. DB 형 변환 에러 대신 "절대 같을 수 없는 시각"으로 바꿔 넘긴다 */
const NEVER = '1970-01-01T00:00:00Z';
const LAST_LOCAL_STAGE = 7; // 8단계는 최종 키라 여기서 확인하지 않는다

/**
 * 브라우저가 말하는 stage 는 믿지 않고, 조각이 진짜로 있는 데까지만 풀었다고 본다.
 * 그래서 stage 숫자나 조각을 고쳐 본 것만으로는 GAME OVER 가 되지 않는다. solvedStage 로 되돌아갈 뿐이다.
 * @param {{ startedAt?: unknown, stage?: unknown, fragments?: unknown }} body
 * @returns {Promise<{ p_started_at: string, p_claimed: number, p_valid: number[] } | null>} 모양이 틀리면 null. 그대로 DB 함수에 넘긴다
 */
export async function readClaim({ startedAt, stage, fragments }) {
  if (typeof startedAt !== 'string' || !Number.isInteger(stage) || stage < 1 || stage > 9) return null;
  if (fragments === null || typeof fragments !== 'object' || Array.isArray(fragments)) return null;
  const valid = [];
  for (let id = 1; id <= LAST_LOCAL_STAGE; id++) {
    const answer = fragments[id];
    if (typeof answer !== 'string' || answer.length > 200 || (await hashAnswer(answer)) !== ANSWER_HASHES[id]) break;
    valid.push(id);
  }
  const usable = ISO_RE.test(startedAt) && !Number.isNaN(Date.parse(startedAt));
  return { p_started_at: usable ? startedAt : NEVER, p_claimed: valid.length, p_valid: valid };
}

/** 이 진행으로 있어야 할 단계 (1~8) */
export const stageOf = (claim) => claim.p_claimed + 1;

/** migrations/004 를 아직 안 돌린 DB: 함수가 없다는 에러 */
export const isMissingFunction = (error) => error?.code === 'PGRST202';
