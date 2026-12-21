// 담당: 김씨 · 접속자(IP)별 요청 횟수 제한 (콘솔 반복문으로 DB 를 채우는 것을 막는다).
// 세는 곳은 DB 다. 서버리스 함수는 여러 개가 따로 떠서 메모리에 세면 서로 모른다. supabase/migrations/005_rate_limit.sql
import { createHmac } from 'node:crypto';
import { db } from './supabase.js';
import { isMissingFunction } from './progress.js';

const HOUR_SEC = 3600;

/** Vercel 이 직접 채우는 헤더라 플레이어가 꾸며 보낼 수 없다. 로컬 개발 서버에는 없다 → null */
const ipOf = (req) => req.headers?.['x-real-ip'] || String(req.headers?.['x-forwarded-for'] ?? '').split(',')[0].trim() || null;

/**
 * 한 번 세고, 한 시간 허용 횟수를 넘었는지 알려 준다.
 * 세지 못하면(005 를 안 돌린 DB·장애) 막지 않는다. 제한이 고장 났다고 게임까지 멈추면 안 된다.
 * @param {string} name 용도 (예: 'start')
 * @param {number} maxPerHour 학교 와이파이처럼 여러 명이 IP 하나를 같이 쓰므로 넉넉하게 잡는다
 */
export async function isOverLimit(req, name, maxPerHour) {
  const ip = ipOf(req);
  if (!ip) return false;
  // IP 는 개인정보라 원문 대신 서버 키로 섞은 값을 저장한다
  const id = createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY).update(ip).digest('hex').slice(0, 32);
  const { data, error } = await db().rpc('hit_rate_limit', { p_key: `${name}:${id}`, p_max: maxPerHour, p_window_sec: HOUR_SEC });
  if (error) {
    if (!isMissingFunction(error)) console.error('[rate-limit]', error);
    return false;
  }
  return data === false;
}
