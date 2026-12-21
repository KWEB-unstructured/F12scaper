// 담당: 김씨 · POST /api/hint — 도움말을 하나 내주고, 내준 개수를 서버에 기록한다 (감점은 이 기록으로 계산한다).
// 요청: { sessionId, stage: 1~8, index: 0~2 }   응답 200: { text }   400: invalid_body | invalid_session   500: db_error
// 같은 도움말을 다시 요청해도 감점은 늘지 않는다 (새로고침 뒤 다시 받을 때).
import { allowMethod, badRequest, readJsonBody } from './_lib/http.js';
import { hasDb, db } from './_lib/supabase.js';
import { HINTS } from './_lib/hints.js';
import { isMissingFunction, UUID_RE } from './_lib/progress.js';

export default async function handler(req, res) {
  if (!allowMethod(req, res, 'POST')) return;
  const { sessionId, stage, index } = readJsonBody(req) ?? {};
  const text = Number.isInteger(stage) && Number.isInteger(index) ? HINTS[stage]?.[index] : undefined;
  if (typeof sessionId !== 'string' || text === undefined) return badRequest(res, 'invalid_body');

  if (!hasDb()) return res.status(200).json({ text, mock: true });
  if (!UUID_RE.test(sessionId)) {
    // 개발용 ?stage= 로 들어온 판(dev-local)은 DB 에 없다. 배포에서는 세션 없이 내주지 않는다
    return process.env.VERCEL_ENV ? badRequest(res, 'invalid_session') : res.status(200).json({ text, mock: true });
  }

  const { data, error } = await db().rpc('record_hint', { p_session_id: sessionId, p_stage: stage, p_count: index + 1 });
  if (error && !isMissingFunction(error)) {
    console.error('[api/hint]', error);
    return res.status(500).json({ error: 'db_error' });
  }
  if (data === 'invalid_session') return badRequest(res, 'invalid_session');
  return res.status(200).json({ text });
}
