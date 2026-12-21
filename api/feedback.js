// 담당: 김씨 · POST /api/feedback — 플레이어 의견(별점·한 줄 의견)을 저장한다.
// 요청: { message, rating?, page: 'start' | 'clear', sessionId?, website? }
// 응답 201: { ok: true }   400: invalid_feedback   429: too_many_feedback   500: db_error
// 표는 supabase/migrations/003_feedback.sql. 읽기는 Supabase Table Editor 나 supabase/queries/feedback.sql
import { allowMethod, badRequest, readJsonBody } from './_lib/http.js';
import { hasDb, db } from './_lib/supabase.js';
import { isOverLimit } from './_lib/rate-limit.js';

const MAX_MESSAGE = 1000;
const PAGES = ['start', 'clear'];
const PER_SESSION_PER_HOUR = 5; // 한 판(세션)에서 한 시간에 보낼 수 있는 수
const PER_IP_PER_HOUR = 20; // 접속자 한 명(IP). 혼자서 아래 전체 합계를 다 채워 남의 의견까지 막지 못하게
const ALL_PER_HOUR = 300; // 전체 합계. 누가 자동으로 쏟아부어도 DB 가 버티게
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// 줄바꿈·탭은 허용하고, 그 밖의 보이지 않는 문자(제어·서식 문자)는 막는다
const INVISIBLE_RE = /(?![\n\r\t])\p{C}/u;

export default async function handler(req, res) {
  if (!allowMethod(req, res, 'POST')) return;

  const body = readJsonBody(req);
  if (!body) return badRequest(res, 'invalid_feedback');

  // 사람 눈에는 안 보이는 입력칸(website). 자동으로 폼을 채우는 봇만 채운다 → 받은 척하고 버린다
  if (body.website) return res.status(201).json({ ok: true });

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const rating = body.rating ?? null;
  const page = body.page;
  const sessionId = typeof body.sessionId === 'string' && UUID_RE.test(body.sessionId) ? body.sessionId : null;
  if (
    message.length < 1 ||
    message.length > MAX_MESSAGE ||
    INVISIBLE_RE.test(message) ||
    !PAGES.includes(page) ||
    (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5))
  ) {
    return badRequest(res, 'invalid_feedback');
  }

  if (!hasDb()) return res.status(201).json({ ok: true, mock: true });

  // 보내는 양 제한: 지난 1시간 동안 이 접속자·전체·이 세션이 보낸 수
  if (await isOverLimit(req, 'feedback', PER_IP_PER_HOUR)) return res.status(429).json({ error: 'too_many_feedback' });
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const all = await db().from('feedback').select('id', { count: 'exact', head: true }).gte('created_at', hourAgo);
  if (all.error) return dbError(res, all.error);
  if (all.count >= ALL_PER_HOUR) return res.status(429).json({ error: 'too_many_feedback' });
  if (sessionId) {
    const mine = await db().from('feedback').select('id', { count: 'exact', head: true }).eq('session_id', sessionId).gte('created_at', hourAgo);
    if (mine.error) return dbError(res, mine.error);
    if (mine.count >= PER_SESSION_PER_HOUR) return res.status(429).json({ error: 'too_many_feedback' });
  }

  let { error } = await db().from('feedback').insert({ session_id: sessionId, page, rating, message });
  // 세션이 이미 지워졌거나 없는 ID 면(외래 키 위반) 세션 없이 저장한다. 의견 자체는 버리지 않는다
  if (error?.code === '23503') ({ error } = await db().from('feedback').insert({ session_id: null, page, rating, message }));
  if (error) return dbError(res, error);

  return res.status(201).json({ ok: true });
}

function dbError(res, error) {
  console.error('[api/feedback]', error);
  return res.status(500).json({ error: 'db_error' });
}
