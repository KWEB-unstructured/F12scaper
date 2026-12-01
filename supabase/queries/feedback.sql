-- 담당: 김씨 · 플레이어 의견 보기 (읽기만 한다). Supabase SQL Editor 에서 블록 하나씩 실행한다.
-- 간단히 볼 때는 Table Editor → feedback 을 열어도 된다.

-- ① 최근 의견 50개 (클리어 화면에서 보낸 의견은 그 판의 기록과 같이)
select f.created_at at time zone 'Asia/Seoul'              as 받은_시각,
       f.page                                              as 화면,
       f.rating                                            as 별점,
       f.message                                           as 의견,
       s.nickname                                          as 닉네임,
       round(extract(epoch from s.finished_at - s.started_at) / 60, 1) as 클리어_분,
       s.hints_used                                        as 힌트
from public.feedback f
left join public.sessions s on s.id = f.session_id
order by f.created_at desc
limit 50;

-- ② 별점 요약
select count(*)                           as 의견_수,
       count(rating)                      as 별점_준_수,
       round(avg(rating), 2)              as 평균_별점,
       count(*) filter (where rating <= 2) as 낮은_별점
from public.feedback;
