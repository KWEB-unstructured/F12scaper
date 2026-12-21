-- 담당: 김씨 · 2026-12-21 · 접속자(IP)별 요청 횟수 제한. /api/start 와 /api/feedback 이 쓴다.
-- Supabase SQL Editor 에 통째로 붙여 넣고 Run. 여러 번 실행해도 안전하다. 기존 기록은 바꾸지 않는다.
-- 이 파일을 돌리기 전에도 게임은 동작한다 (제한만 꺼져 있다). 돌리는 순간부터 제한이 켜진다.

-- key 는 "용도:IP 를 되돌릴 수 없게 섞은 값" (api/_lib/rate-limit.js). IP 원문은 저장하지 않는다
create table if not exists public.rate_limits (
  key          text primary key,
  window_start timestamptz not null default now(),
  hits         integer not null default 1
);
create index if not exists rate_limits_window_idx on public.rate_limits (window_start);
alter table public.rate_limits enable row level security;

-- 한 번 셀 때마다 부른다. 아직 괜찮으면 true, 넘었으면 false. p_window_sec 이 지나면 처음부터 다시 센다
create or replace function public.hit_rate_limit(p_key text, p_max integer, p_window_sec integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_hits integer;
begin
  insert into public.rate_limits as r (key) values (p_key)
  on conflict (key) do update
     set hits         = case when r.window_start <= now() - make_interval(secs => p_window_sec) then 1 else r.hits + 1 end,
         window_start = case when r.window_start <= now() - make_interval(secs => p_window_sec) then now() else r.window_start end
  returning hits into v_hits;

  -- 새로 세기 시작할 때마다 하루 지난 줄을 조금씩 치운다 (표가 계속 커지지 않게)
  if v_hits = 1 then
    delete from public.rate_limits where key in (
      select key from public.rate_limits where window_start < now() - interval '1 day' limit 100 for update skip locked
    );
  end if;
  return v_hits <= p_max;
end;
$$;

-- 서버(service_role)만 부른다
revoke execute on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;

notify pgrst, 'reload schema';
