-- 담당: 김씨 · 2026-12-21 · 힌트 사용 수와 단계 통과 시각을 서버가 기록하고, 시간 조작을 가려낸다.
-- Supabase SQL Editor 에 통째로 붙여 넣고 Run. 여러 번 실행해도 안전하다. 기존 기록은 바꾸지 않는다.
-- 이 파일을 돌리기 전에도 게임은 동작한다 (서버가 예전 finish_session 으로 처리한다). 돌리는 순간부터 검사가 켜진다.

-- 1. 세션에 기록할 칸
--    checkpoints 가 null 이면 "이 기능이 생기기 전에 시작한 판" → 예전 규칙으로 처리한다.
--    그래서 칸을 먼저 만들고(기존 행은 null) 기본값은 나중에 건다 (새 판만 '{}' 로 시작한다).
alter table public.sessions add column if not exists server_hints jsonb not null default '{}'::jsonb; -- {"4": 2} 단계별로 서버가 내준 힌트 수
alter table public.sessions add column if not exists checkpoints  jsonb;       -- {"1": 시작 후 ms, ...} 서버가 확인한 단계 통과 시각
alter table public.sessions alter column checkpoints set default '{}'::jsonb;
alter table public.sessions add column if not exists tampered_at  timestamptz; -- 시간 조작이 드러난 시각. 값이 있으면 이 판은 끝(GAME OVER)

-- 2. 힌트를 내줄 때마다 사용 수를 기록한다. 같은 힌트를 다시 달라고 해도 더 늘지 않는다.
create or replace function public.record_hint(p_session_id uuid, p_stage integer, p_count integer)
returns text
language plpgsql
set search_path = ''
as $$
begin
  update public.sessions
     set server_hints = case when finished_at is null
           then jsonb_set(server_hints, array[p_stage::text], to_jsonb(greatest(coalesce((server_hints ->> p_stage::text)::integer, 0), p_count)))
           else server_hints end
   where id = p_session_id;
  return case when found then 'ok' else 'invalid_session' end;
end;
$$;

-- 3. 진행 확인. 단계 화면을 그릴 때(sync)와 최종 키를 보낼 때(finish) 같은 검사를 한다.
--    p_claimed: 클라이언트가 "풀었다"고 하는 단계 수 (0~7),  p_valid: 그중 정답을 실제로 아는 단계 번호들 (API 가 해시로 확인)
--    조작으로 보는 것 (정상 플레이에서는 나올 수 없는 것만):
--      ① 시작 시각이 서버 기록과 다르다
--      ② 풀지 않은 단계를 풀었다고 한다
--      ③ 시작한 지 p_min_ranked_ms 도 안 된 판에 5단계 이상을 한꺼번에 가져왔다 (다 푼 뒤 새 판으로 갈아끼우기)
create or replace function public.check_progress(
  p_session_id     uuid,
  p_started_at     timestamptz,
  p_claimed        integer,
  p_valid          integer[],
  p_min_ranked_ms  integer
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  s          public.sessions%rowtype;
  v_elapsed  bigint;
  v_points   jsonb;
  v_new      integer := 0;
  v_bad      boolean := false;
begin
  select * into s from public.sessions where id = p_session_id for update;
  if not found then return 'invalid_session'; end if;
  if s.finished_at is not null then return 'ok'; end if;
  if s.tampered_at is not null then return 'tampered'; end if;

  v_elapsed := floor(extract(epoch from (now() - s.started_at)) * 1000);
  v_bad := p_started_at is distinct from s.started_at;

  if s.checkpoints is not null then
    v_points := s.checkpoints;
    for i in 1..p_claimed loop
      if v_points ? i::text then continue; end if;      -- 전에 확인한 단계는 다시 묻지 않는다
      if not (i = any (p_valid)) then v_bad := true; exit; end if;
      v_points := v_points || jsonb_build_object(i::text, v_elapsed);
      v_new := v_new + 1;
    end loop;
    if v_new >= 5 and v_elapsed < p_min_ranked_ms then v_bad := true; end if;
  end if;

  if v_bad then
    update public.sessions set tampered_at = now() where id = s.id;
    return 'tampered';
  end if;
  if v_new > 0 then
    update public.sessions set checkpoints = v_points where id = s.id;
  end if;
  return 'ok';
end;
$$;

-- 4. 최종 키 처리 (002 의 finish_session 을 대신한다). 다른 점:
--    조작 검사 · 힌트 수는 서버 기록과 클라이언트 값 중 큰 쪽 · 단계 통과 기록이 이상하면 랭킹에서만 뺀다
create or replace function public.finish_session_v2(
  p_session_id     uuid,
  p_correct        boolean,
  p_hints          jsonb,       -- 클라이언트가 보낸 단계별 힌트 수
  p_penalty_min    integer[],   -- 힌트 1·2·3 의 감점 (분). src/core/rules.js 의 HINT_PENALTY_MIN
  p_stage_times    jsonb,
  p_started_at     timestamptz, -- 클라이언트가 들고 있던 시작 시각. null 이면 예전 화면(새로고침 전)에서 보낸 요청
  p_claimed        integer,
  p_valid          integer[],
  p_max_wrong      integer,
  p_min_ranked_ms  integer,
  p_min_gap_ms     integer      -- 단계 사이가 이보다 짧으면 사람이 푼 것으로 보지 않는다 (랭킹 제외)
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  s          public.sessions%rowtype;
  v_elapsed  bigint;
  v_final    integer;
  v_rank     integer;
  v_hints    jsonb := '{}'::jsonb;
  v_used     integer;
  v_total    integer := 0;
  v_penalty  bigint := 0;
  v_ranked   boolean;
  v_prev     bigint := 0;
  v_at       bigint;
begin
  select * into s from public.sessions where id = p_session_id for update;
  if not found then return jsonb_build_object('status', 'invalid_session'); end if;

  -- 이미 클리어한 세션: 저장된 결과 그대로 (멱등)
  if s.finished_at is not null then
    select (select count(*) from public.rankings o where o.final_time < r.final_time)::integer + 1
      into v_rank from public.rankings r where r.session_id = s.id;
    return jsonb_build_object('status', 'ok', 'final_time', s.final_time, 'rank', v_rank);
  end if;

  if s.tampered_at is not null then return jsonb_build_object('status', 'tampered'); end if;
  if p_started_at is not null then
    if public.check_progress(p_session_id, p_started_at, p_claimed, p_valid, p_min_ranked_ms) = 'tampered' then
      return jsonb_build_object('status', 'tampered');
    end if;
    select * into s from public.sessions where id = p_session_id; -- check_progress 가 적은 통과 시각을 다시 읽는다
  end if;

  if s.wrong_attempts >= p_max_wrong then return jsonb_build_object('status', 'too_many_attempts'); end if;
  if not p_correct then
    update public.sessions set wrong_attempts = wrong_attempts + 1 where id = s.id;
    return jsonb_build_object('status', 'wrong');
  end if;

  for i in 1..8 loop
    v_used := least(greatest(coalesce((p_hints ->> i::text)::integer, 0), coalesce((s.server_hints ->> i::text)::integer, 0)), array_length(p_penalty_min, 1));
    if v_used > 0 then
      v_hints := v_hints || jsonb_build_object(i::text, v_used);
      v_total := v_total + v_used;
      for j in 1..v_used loop v_penalty := v_penalty + p_penalty_min[j] * 60000; end loop;
    end if;
  end loop;

  v_elapsed := floor(extract(epoch from (now() - s.started_at)) * 1000);
  v_final := least(v_elapsed + v_penalty, 2000000000);

  v_ranked := v_elapsed >= p_min_ranked_ms;
  if s.checkpoints is not null then
    for i in 1..7 loop
      v_at := (s.checkpoints ->> i::text)::bigint;
      if v_at is null or v_at - v_prev < p_min_gap_ms then v_ranked := false; exit; end if;
      v_prev := v_at;
    end loop;
  end if;

  update public.sessions
     set finished_at = now(), hints_used = v_total, stage_times = p_stage_times, final_time = v_final
   where id = s.id;
  if v_ranked then
    insert into public.rankings (session_id, nickname, final_time, hints_used) values (s.id, s.nickname, v_final, v_total);
    select count(*)::integer + 1 into v_rank from public.rankings where final_time < v_final;
  end if;
  return jsonb_build_object('status', 'ok', 'final_time', v_final, 'rank', v_rank, 'hints', v_hints);
end;
$$;

-- 5. 권한: 서버(service_role)만 부른다. 브라우저 키로 부르는 길을 닫는다
revoke execute on function public.record_hint(uuid, integer, integer) from public, anon, authenticated;
revoke execute on function public.check_progress(uuid, timestamptz, integer, integer[], integer) from public, anon, authenticated;
revoke execute on function public.finish_session_v2(uuid, boolean, jsonb, integer[], jsonb, timestamptz, integer, integer[], integer, integer, integer) from public, anon, authenticated;
grant execute on function public.record_hint(uuid, integer, integer) to service_role;
grant execute on function public.check_progress(uuid, timestamptz, integer, integer[], integer) to service_role;
grant execute on function public.finish_session_v2(uuid, boolean, jsonb, integer[], jsonb, timestamptz, integer, integer[], integer, integer, integer) to service_role;

-- API 가 새 함수를 바로 찾도록 목록을 새로 읽힌다
notify pgrst, 'reload schema';
