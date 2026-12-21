// 담당: 김씨 · POST /api/start — 세션을 만들고 서버 시각으로 시작 시각을 기록한다.
// 요청: { nickname }  응답 201: { sessionId, startedAt }  400: { error: 'invalid_nickname' }  429: { error: 'too_many_starts' }
import { randomUUID } from 'node:crypto';
import { allowMethod, badRequest } from './_lib/http.js';
import { hasDb, db } from './_lib/supabase.js';
import { cleanNickname, isAllowedNickname } from './_lib/profanity.js';
import { isOverLimit } from './_lib/rate-limit.js';

const PER_IP_PER_HOUR = 100; // 같은 와이파이를 쓰는 강의실 하나가 동시에 해도 남을 만큼

export default async function handler(req, res) {
  if (!allowMethod(req, res, 'POST')) return;

  const nickname = cleanNickname(req.body?.nickname);
  if (!isAllowedNickname(nickname)) return badRequest(res, 'invalid_nickname');

  if (!hasDb()) {
    return res.status(201).json({ sessionId: randomUUID(), startedAt: new Date().toISOString(), mock: true });
  }

  if (await isOverLimit(req, 'start', PER_IP_PER_HOUR)) return res.status(429).json({ error: 'too_many_starts' });

  const { data, error } = await db()
    .from('sessions')
    .insert({nickname})
    .select('id, started_at')
    .single();

  if (error) {
    console.error(`[api/start]`, error);
    return res.status(500).json({ error: 'db_error'});
  }

  return res.status(201).json({ sessionId: data.id, startedAt: data.started_at });
}
