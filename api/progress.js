// 담당: 김씨 · POST /api/progress — 단계 화면을 그릴 때마다 진행 상황을 서버 기록과 맞춰 본다.
// 요청: { sessionId, startedAt, stage, fragments }   (전부 진행 저장 f12escape:progress 에 있는 값 그대로)
// 응답 200: { ok: true, stage } (stage = 조각으로 확인한 진짜 단계. 화면이 다르면 그리로 옮긴다) | { ok: false, tampered: true }   400: invalid_body | invalid_session   500: db_error
// 조작 판정 기준은 supabase/migrations/004_anti_tamper.sql 의 check_progress.
import { allowMethod, badRequest, readJsonBody } from './_lib/http.js';
import { hasDb, db } from './_lib/supabase.js';
import { readClaim, stageOf, isMissingFunction, UUID_RE, SWAP_MS } from './_lib/progress.js';

export default async function handler(req, res) {
  if (!allowMethod(req, res, 'POST')) return;
  const body = readJsonBody(req);
  const claim = body && (await readClaim(body));
  if (!claim || typeof body.sessionId !== 'string') return badRequest(res, 'invalid_body');

  if (!hasDb()) return res.status(200).json({ ok: true, mock: true });
  if (!UUID_RE.test(body.sessionId)) return badRequest(res, 'invalid_session');

  const { data, error } = await db().rpc('check_progress', { p_session_id: body.sessionId, ...claim, p_min_ranked_ms: SWAP_MS });
  if (isMissingFunction(error)) return res.status(200).json({ ok: true, stage: stageOf(claim) });
  if (error) {
    console.error('[api/progress]', error);
    return res.status(500).json({ error: 'db_error' });
  }
  if (data === 'invalid_session') return badRequest(res, 'invalid_session');
  return res.status(200).json(data === 'tampered' ? { ok: false, tampered: true } : { ok: true, stage: stageOf(claim) });
}
