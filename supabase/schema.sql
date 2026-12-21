-- 담당: 김씨 · Supabase SQL Editor 에서 실행한다.
-- 새 프로젝트: 이 파일 → migrations/ 의 파일을 번호 순서대로 실행한다.
-- 이미 이 파일을 실행한 DB: 아직 안 돌린 migrations/ 파일만 실행한다.
-- 모든 접근은 Vercel 함수(service_role)로만 한다. RLS 를 켜고 정책을 만들지 않으면
-- anon 키로는 읽기·쓰기가 모두 막힌다. 공개 정책을 추가하지 말 것.

create table if not exists public.sessions (
  id           uuid primary key default gen_random_uuid(),
  nickname     text not null check (char_length(nickname) between 1 and 16),
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  hints_used   integer not null default 0,
  wrong_attempts integer not null default 0, -- 오답 횟수
  stage_times  jsonb not null default '{}'::jsonb,
  final_time   integer,                    -- ms, 클리어 전에는 null (migrations/002)
  server_hints jsonb not null default '{}'::jsonb, -- 단계별로 서버가 내준 힌트 수 (migrations/004)
  checkpoints  jsonb default '{}'::jsonb,  -- 서버가 확인한 단계 통과 시각 (시작 후 ms). null 이면 004 이전에 시작한 판
  tampered_at  timestamptz                 -- 시간 조작이 드러난 시각 (GAME OVER)
);

create table if not exists public.rankings (
  session_id   uuid primary key references public.sessions(id) on delete cascade,
  nickname     text not null,
  final_time   integer not null,           -- ms (클리어 시간 + 힌트 패널티)
  hints_used   integer not null,
  created_at   timestamptz not null default now()
);

create index if not exists rankings_final_time_idx on public.rankings (final_time asc);

alter table public.sessions enable row level security;
alter table public.rankings enable row level security;

-- 플레이어 의견 (migrations/003). /api/feedback 만 쓴다
create table if not exists public.feedback (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  session_id  uuid references public.sessions(id) on delete set null,
  page        text not null check (page in ('start', 'clear')),
  rating      smallint check (rating between 1 and 5),
  message     text not null check (char_length(message) between 1 and 1000)
);
create index if not exists feedback_created_at_idx on public.feedback (created_at desc);
create index if not exists feedback_session_idx on public.feedback (session_id);
alter table public.feedback enable row level security;

-- 접속자별 요청 횟수 (migrations/005). /api/start·/api/feedback 만 쓴다
create table if not exists public.rate_limits (
  key          text primary key,
  window_start timestamptz not null default now(),
  hits         integer not null default 1
);
create index if not exists rate_limits_window_idx on public.rate_limits (window_start);
alter table public.rate_limits enable row level security;
