-- 담당: 김씨 · 2026-12-01 · 플레이어 의견(피드백) 저장. 이미 schema.sql·002 를 실행한 DB 에 한 번만 실행한다.
-- Supabase SQL Editor 에 통째로 붙여 넣고 Run. 여러 번 실행해도 안전하다.
-- 읽기·쓰기는 /api/feedback (service_role) 만 한다. RLS 를 켜고 정책을 만들지 않는다 (sessions·rankings 와 같다).

create table if not exists public.feedback (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  -- 누가 보냈는지 알면 그 판의 기록(단계 시간 등)과 같이 볼 수 있다. 세션을 지워도 의견은 남긴다
  session_id  uuid references public.sessions(id) on delete set null,
  page        text not null check (page in ('start', 'clear')),        -- 어느 화면에서 보냈나
  rating      smallint check (rating between 1 and 5),                -- 별점 (안 줘도 된다)
  message     text not null check (char_length(message) between 1 and 1000)
);

create index if not exists feedback_created_at_idx on public.feedback (created_at desc);
create index if not exists feedback_session_idx on public.feedback (session_id);

alter table public.feedback enable row level security;
