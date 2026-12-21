// 담당: 형씨 · Application (쿠키)
// 화면에는 "관리자(admin)만 볼 수 있는 글입니다"만 보인다. 첫 진입 때 쿠키 role=student 를 심고,
// 플레이어가 Application 탭에서 role 을 admin 으로 고치면 조각이 나타난다 (바로 열린다. 새로고침해도 된다).
// 쿠키는 반드시 document.cookie 로 심는다 (서버가 심으면 HttpOnly 가 될 수 있음).
// 진행 상황(4단계에 있다는 것)은 쿠키가 아니라 localStorage(core/state.js)에 있고, 저장을 통째로 지워도 새로고침하면 되살아난다 (core/keep.js).

// 화면에 보여 줄 조각 (퍼즐 안에 숨긴 원문이라 커밋 예외. CLAUDE.md 규칙 7)
// 글자 코드 XOR maskAt(i) 로 인코딩해 둔다. 바꿀 때: npm run encode -- "조각"
const CODES = [127, 123, 116, 86];
const maskAt = (i) => (i * 7 + 13) & 63;
const revealFragment = () => String.fromCharCode(...CODES.map((c, i) => c ^ maskAt(i)));

/** role 쿠키 값들. 플레이어가 새 줄로 추가하면 같은 이름이 둘일 수 있어서 모두 본다 */
const readRoles = () => [...document.cookie.matchAll(/(?:^|;\s*)role=([^;]*)/g)].map((m) => m[1]);
/** 대소문자·앞뒤 공백·따옴표는 봐준다 (Admin, "admin") */
const isAdmin = () => readRoles().some((v) => v.replace(/%20|%22|["\s]/gi, '').toLowerCase() === 'admin');

/** 쿠키를 지켜보는 간격 (ms). 고치면 새로고침하지 않아도 글이 열린다 */
const WATCH_MS = 500;

/** @type {import('./types.js').Stage} */
export default {
  id: 4,
  title: '관리자만 볼 수 있는 글',
  tool: 'Application(애플리케이션) — 쿠키',
  toolUsage: '로그인·세션 문제를 디버깅할 때 쿠키와 저장소 값을 확인하고 지운다.',
  // 주인공 독백 (2026-11-24 결정 2-1). TODO(형씨): 정씨가 독백 말투로만 바꿨다. 다듬기
  guide: [
    '여기서부터는 어느 탭을 열어야 할지 스스로 찾아야 할 것 같아.',
    '관리자만 볼 수 있는 글이래. 그런데 이 블로그는 내 등급을 어떻게 기억하고 있는 걸까?',
  ],
  answerHash: '314ccf65bc8d331eec3131759c7d699d1960f53f8bae01db7fc8351ae387407e', // 원문은 CODES (npm run encode)
  taunts: [
    '관리자 권한이 확인되지 않았습니다. 이 접근은 기록됩니다.',
    '회원 등급이 변경되지 않았습니다. 일반 회원에게 이 글은 열리지 않습니다.',
    '입력값 거부: 먼저 회원 신원을 증명하십시오.',
  ],
  mount(el, ctx) {
    let watch = 0;

    const open = () => {
      clearInterval(watch);
      el.innerHTML = `<p class="post-lock is-open">관리자로 확인되었습니다. 글을 표시합니다.</p><p>접근 코드: <code data-code></code></p>`;
      el.querySelector('[data-code]').textContent = revealFragment();
      // 4단계 반전 (2026-11-24 결정 3-2): 크롤러 관리 프로그램 화면 + 10년 전 로그. 장면은 content/interludes.js 의 'reveal'.
      // 이미 본 장면이면 바로 넘어간다. TODO(형씨): 장면 뒤 대사 다듬기 (반전 뒤라 크롤러 이름이 드러난다)
      ctx.playScene('reveal').then(() => {
        ctx.say('관리자 등급이 됐어. 화면에 나온 코드를 입력해 보자.');
        ctx.taunt('회원 등급 변조가 감지되었습니다. 이 사실은 기록됩니다.');
      });
    };

    /** 쿠키가 없을 때만 학생으로 심는다. 플레이어가 지웠어도 다시 생겨서 고칠 줄이 늘 있다 */
    const plant = () => {
      if (!readRoles().length) document.cookie = 'role=student; path=/; SameSite=Lax';
    };

    plant();
    if (isAdmin()) {
      open();
    } else {
      // 현재 등급(role=student)은 화면에 적지 않는다. 쿠키 이름·값은 Application 탭에서 직접 찾는다
      el.innerHTML = `<p class="post-lock">🔒 관리자(admin)만 볼 수 있는 글입니다.</p>`;
      if (!readRoles().length) {
        el.append(Object.assign(document.createElement('p'), { className: 'puzzle-empty', textContent: '이 브라우저는 쿠키가 막혀 있어 이 글을 열 수 없습니다. 브라우저 설정에서 쿠키를 허용한 뒤 새로고침해 주세요.' }));
      }
      watch = setInterval(() => (isAdmin() ? open() : plant()), WATCH_MS);
    }

    // 단계를 떠나면 퍼즐용 쿠키를 치운다. (새로고침으로는 이 정리 함수가 불리지 않는다)
    return () => {
      clearInterval(watch);
      document.cookie = 'role=; max-age=0; path=/';
    };
  },
};
