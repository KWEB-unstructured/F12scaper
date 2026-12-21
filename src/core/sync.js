// 담당: 김씨 · 단계 화면을 그릴 때마다 진행 상황을 서버 기록과 맞춰 본다 (POST /api/progress).
// 서버가 "조작됨"이라고 하면 onTampered 를 한 번 부르고, 진짜 단계가 화면과 다르면(stage·조각을 고친 경우) onStage 로 알려 준다. 통신이 안 되면 잠시 뒤 다시 해 보고, 끝내 안 돼도 게임은 막지 않는다.
import { sendProgress } from './api.js';

const RETRY_MS = [0, 4000, 15000];

/** 서버에 보내는 진행 확인용 필드. 최종 키 요청(screens/stage.js)에도 같은 것을 붙인다 */
export const claimOf = (p) => ({ startedAt: p.startedAt, stage: p.stage, fragments: { ...p.fragments } });

/**
 * @param {import('./state.js').Progress} p
 * @param {() => void} onTampered
 * @param {(stage: number) => void} onStage 서버가 확인한 단계가 지금 화면과 다를 때
 * @returns {() => void} 그만두기 (화면을 떠날 때)
 */
export function syncProgress(p, onTampered, onStage) {
  const payload = { sessionId: p.sessionId, ...claimOf(p) };
  let stopped = false;
  let timer = 0;
  const attempt = (n) => {
    timer = setTimeout(async () => {
      try {
        const res = await sendProgress(payload);
        if (stopped) return;
        if (res?.tampered) onTampered();
        else if (res?.stage && res.stage !== payload.stage) onStage(res.stage);
      } catch (err) {
        // 400 은 다시 보내도 같다. 그 밖(네트워크·500)만 다시
        if (!stopped && err.status !== 400 && n + 1 < RETRY_MS.length) attempt(n + 1);
      }
    }, RETRY_MS[n]);
  };
  attempt(0);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
