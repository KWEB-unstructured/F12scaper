// 화면 공통 문구. 단계별 대사와 힌트는 각 stages/stageN.js, 프롤로그 대사는 content/prologue.js 에 둔다.
// 담당: 형씨(문구)

export const SITE_NAME = 'THE ARCHIVE';

export const ETHICS_NOTICE =
  '이 게임의 모든 퍼즐은 이 페이지 안에서만 이루어집니다. 권한 없이 다른 사이트의 쿠키나 요청을 조작하는 것은 불법이 될 수 있습니다.';

/** 시작 화면 (타이틀). TODO(형씨): 문구 다듬기 */
export const START = {
  /** 화면 위 양쪽 구석의 작은 상태 표시 */
  corner: { left: 'library-pc-07 · 오후 5:41', right: '연결 상태: 불안정' },
  /** 제목 위 한 줄. 사이트가 플레이어를 부르는 듯한 문구 */
  tagline: '본격 F12 창과 친해지기 게임',
  mission: [
    '도서관에서 과제를 하던 당신은 수상한 웹사이트에 갇힌다.',
    '브라우저 개발자 도구(F12)로 숨겨진 단서를 찾아 탈출하라.',
  ],
  startLabel: '접속하기',
  rankingLabel: '랭킹 보기',
  browserNote: 'PC 크롬(또는 엣지) 브라우저를 권장합니다.',
};

/** 닉네임 입력 화면 (도서관 PC 로그인으로 연출) */
export const LOGIN = {
  bar: '도서관 PC-07 · 이용자 로그인',
  title: '이용자 로그인',
  desc: '이름은 랭킹에 표시됩니다. (1~16자)',
  label: '이름',
  submit: '로그인',
};

/** 정답 입력창 앞 프롬프트 */
export const PROMPT = 'ghost@the-archive:~$'; // 브라우저가 주인공을 정체불명의 객체(유령)로 인식한다

/** 단계 화면의 사이트 주소. 단계 번호로 만든다 (퍼즐 내용이 드러나지 않게 중립적인 이름) */
export const stageUrl = (id) => `http://the-archive.invalid/room/${id}`;

/** 단계 통과 연출 문구. TODO(형씨): 8단계 문구는 결말이 정해지면 다시 보기 */
export const STAGE_CLEAR = {
  title: 'ACCESS GRANTED',
  finalTitle: 'ESCAPE COMPLETE',
};

/** 단계 화면 버튼·확인 창 문구 */
export const GAME_UI = {
  askBrowser: '도움말 보기',
  askMeta: (used, total, nextMin) => (used >= total ? `(${used}/${total})` : `(${used}/${total} · +${nextMin}분)`),
  hintTitle: (n) => `도움말 ${n}을 열까요?`,
  hintBody: (min) => `도움말을 열면 기록에 ${min}분이 더해집니다.`,
  hintOk: '도움말 열기',
  hintFailed: '생각이 이어지지 않아. 잠시 뒤에 다시 떠올려 보자. (기록에 시간은 더해지지 않았어)',
  /** 진행 저장의 stage·조각을 고쳐서 서버가 진짜 단계로 되돌렸을 때 */
  stageRestored: '저장된 값을 고쳐 봐도 제자리로 돌아오네. 풀었는지는 서버가 따로 확인하나 봐.',
  hintLabel: (n, total) => `도움말 ${n}/${total}`,
  menu: '메뉴',
  reset: '처음부터 다시',
  resetTitle: '처음부터 다시 시작할까요?',
  resetBody: '진행 상황과 기록이 모두 지워집니다.',
  resetOk: '지우고 다시 시작',
  cancel: '취소',
  submit: '등록',
  /** 정답 입력칸 (블로그 댓글란 모양). 화면에는 안 보이고 스크린 리더가 읽는다 */
  answerLabel: '찾은 조각 입력',
  placeholder: '찾은 조각을 입력하고 Enter',
};

/**
 * 단계 화면 = 프롤로그의 그 블로그 안 (2026-12-01 시안 D). 단계 하나가 비공개 글 한 편이다.
 * 메뉴 이름·방문자 수는 프롤로그 블로그(content/prologue.js ARCHIVE)와 맞춘다.
 */
export const BLOG_UI = {
  postTag: '잡담',
  /**
   * 단계(글)마다 쓴 시각. 1단계는 프롤로그 글 목록의 "다음에 올 사람에게"(2016-11-24) 그 글이라 날짜를 맞추고,
   * 뒤로 갈수록 조금씩 늦어진다. 8단계는 반전 로그의 "관리자 계정을 페이지 안에 격리"(23:59) 1분 전.
   */
  postDates: ['2016-11-24 22:03', '2016-11-24 22:17', '2016-11-24 22:40', '2016-11-24 23:02', '2016-11-24 23:18', '2016-11-24 23:31', '2016-11-24 23:47', '2016-11-24 23:58'],
  /** 8단계: 블로그가 무너진 화면의 글 머리 */
  brokenTag: '—',
  brokenDate: '0000-00-00 00:00',
  brokenLocked: '[오류]',
  locked: '[비공개]',
  postCount: (n, total) => `비공개 글 ${n} / ${total}`,
  replies: '댓글',
  /** 옆줄 */
  visitor: 'VISITOR',
  stay: '머문 시간',
  posts: '비공개 글',
  lockedPost: '비공개 글입니다',
  memo: '최근 메모',
  logOpen: '기록',
  /** 자막 앞 화자 표시 (주인공 독백) */
  me: '나',
  /** 크롤러 댓글의 시각 */
  now: '방금',
  /** 기록 창 */
  logTitle: '기록',
  logSub: '지금까지의 메모 · 도움말 · 댓글',
  logNow: '지금',
  logGot: (n) => `✓ 조각 ${n}`,
  logEmpty: '아직 남긴 메모가 없습니다.',
  close: '닫기',
};

/** 클리어 화면 제목. TODO(형씨): 결말 미정 — 결말이 정해지면 바꾼다 */
export const CLEAR_TITLE = '탈출 성공';

/**
 * 클리어 화면 (2026-12-17 시안 G1 · 도서관 열람 영수증). 결말에서 도서관 의자에 앉아 깨어난 뒤라,
 * 기록을 열람실 좌석 이용 영수증처럼 보여 준다. 숫자는 진행 기록(core/state.js)에서 채운다.
 */
export const CLEAR = {
  kicker: 'ESCAPE COMPLETE',
  lead: '축하합니다! 탈출에 성공하셨습니다.',
  receiptLabel: '열람실 이용 영수증',
  receiptTitle: '중앙도서관 열람실 이용내역',
  seat: '좌석 번호 0002',
  checkIn: '입실',
  checkOut: '퇴실',
  user: '이용자',
  subtotal: '소계',
  hints: (n) => `도움말 ${n}회`,
  total: '합계',
  crawler: '크롤러 수집 기록',
  crawlerCount: '0건',
  statTime: '최종 기록',
  statRank: '순위',
  statHints: '도움말',
  rank: (n) => `${n}위`,
  /** 서버가 순위를 안 준 기록 (api/verify.js 의 랭킹 기준). 기다려도 순위가 생기지 않는다 */
  rankNone: '제외',
  rankNoneWhy: '랭킹에는 오르지 않는 기록이에요. 5분 안에 깼거나, 단계를 통과한 시각이 서버에 제대로 남지 않으면 빠집니다. 탈출은 그대로 인정돼요.',
  rankNoneMine: '랭킹 제외',
  hintCount: (n) => `${n}회`,
  ranking: '랭킹 보기',
  share: '기록 공유',
  shared: '복사했어요',
  shareFailed: '복사하지 못했어요',
  /** 기록 공유: 클립보드에 이 글과 게임 주소를 넣는다 (클립보드가 막히면 공유 창) */
  shareText: (time, rank) => `F12 이스케이프 탈출 성공 · ${time}${rank ? ` · ${rank}위` : ''}`,
  reset: '처음부터 다시',
  toolsTitle: (n) => `오늘 익힌 개발자 도구 ${n}가지`,
};

/** 시간 조작이 드러난 순간의 연출 (ui/time-loop.js). TODO(형씨): 문구 다듬기 */
export const TIME_LOOP = {
  label: '시간선 연출',
  ask: '시간을 조작하려고 한 거니?',
  over: 'GAME OVER',
  skip: '건너뛰기 ≫',
  /** 터널을 떠다니는 시각들 (지금 시각은 코드가 앞에 붙인다) */
  stamps: ['2016-11-24 23:59', '1970-01-01 00:00', '9999-12-31 23:59', 'NaN:NaN:NaN', '2016-11-24 23:59', 'undefined'],
};

/** 게임오버 화면: 클리어 화면(CLEAR)과 같은 틀에 이 문구만 덮어쓴다. TODO(형씨): 문구 다듬기 */
export const GAME_OVER = {
  null: 'NULL',
  kicker: 'TIMELINE NOT FOUND',
  title: 'GAME OVER',
  lead: '시간을 고치려다 시간선 밖으로 밀려났습니다.',
  stamp: '무효',
  crawlerCount: '1건',
  whyTitle: '왜 게임오버인가요?',
  why: [
    ['서버의 시계', '시작 시각과 단계 통과 시각은 서버에도 적혀 있습니다. 이 브라우저의 기록이 그것과 달랐습니다.'],
    ['이 판의 기록', '랭킹에 올라가지 않고, 이어서 할 수도 없습니다. 처음부터 다시 하면 새 시간선에서 시작합니다.'],
    ['고친 적이 없다면', '저희 쪽 문제일 수 있습니다. 아래 의견 칸에 어떤 상황이었는지 적어 주세요.'],
  ],
  letter: [
    '저장된 값을 찾아 고쳐 본 것부터가 개발자 도구를 제대로 쓰고 있다는 뜻이에요.',
    '다만 브라우저에 있는 값은 누구나 바꿀 수 있어서, 진짜 서비스는 중요한 값을 서버에서 다시 확인해요. 방금 겪은 것처럼요.',
  ],
};

/**
 * 후속작 응원 (카카오페이 송금코드). 시작 화면 아래 한 줄과 클리어 화면 "제작진의 말".
 * 이야기 속 인물이 아니라 제작진이 직접 하는 말이다. 후속작은 약속이 아니라 응원 목표로 말한다.
 * 게임 분위기를 깨지 않게 짧고 담백하게 쓴다 (느낌표·"큰 힘" 같은 광고 말투는 피한다).
 * url 이 비어 있으면 버튼이 "준비 중"으로 막힌다. qr 은 url 로 만든 그림 (public/support/).
 * url 을 바꾸면 그림도 다시 만든다 (QR 이 옛 링크를 가리키지 않게). TODO(형씨): 문구 다듬기
 */
export const SUPPORT = {
  openLabel: '후속작 응원하기',
  clearTitle: '제작진의 말',
  clearBody: [
    '끝까지 와 주셔서 고마워요. 이 게임은 학부생 셋이 4주 동안 만들었어요.',
    '다음에는 코드를 직접 뜯어고치며 F12 로 더 깊이 들어가는 후속작을 Steam 에 내고 싶어요. 응원이 목표에 닿으면 개발을 시작할게요.',
  ],
  url: 'https://qr.kakaopay.com/FMJTEuYWP',
  qr: '/support/kakaopay.svg',
  qrAlt: '카카오페이 송금 QR',
  dialogTitle: '후속작 응원하기',
  dialogNote: '보내 주신 응원은 Steam 후속작 개발에 써요.',
  dialogHint: '휴대폰 카메라로 찍으면 카카오페이 송금 화면이 열려요.',
  dialogLink: '휴대폰으로 보고 있다면 여기를 누르세요',
  notReady: '준비 중이에요',
  closeLabel: '닫기',
};

/** 단계에 taunts 가 없을 때 쓰는 크롤러 기본 경고 */
export const DEFAULT_TAUNTS = ['허가되지 않은 입력입니다. 이 접근은 기록됩니다.', '화면에 보이는 것만으로는 통과할 수 없습니다.'];

/** 같은 단계에서 여러 번 틀렸을 때 주인공이 힌트를 떠올린다 (독백). TODO(형씨): 문구 다듬기 */
export const HINT_SUGGEST = '너무 오래 붙잡고 있었나… 힌트를 볼까? (기록에 시간이 더해지긴 하지만)';

/** 8단계 서버 검증 실패 */
export const SERVER_DOWN = '서버가 응답하지 않습니다. 잠시 후 다시 입력하세요.';
export const TOO_MANY_ATTEMPTS = '비정상 시도가 너무 많아 입력이 차단되었습니다.';

/**
 * 8단계 콘솔 종료 요청이 400 으로 거절됐을 때 주인공 독백 (JSON.stringify 를 빠뜨렸거나 key 가 없을 때).
 * 서버가 응답 message 에 이유를 적어 주니, 그쪽을 보게 유도한다. TODO(형씨): 문구 다듬기
 */
export const TERMINATE_REJECTED = '요청이 거절됐어. 서버가 뭐라고 답했는지 응답을 열어 보자. (Network(네트워크) 탭이나 .then(r => r.json()))';

/**
 * 의견 보내기 (시작 화면 "의견 보내기" 창 · 클리어 화면 아래). 저장은 /api/feedback → Supabase feedback 표.
 * TODO(형씨): 문구 다듬기
 */
export const FEEDBACK = {
  openLabel: '의견 보내기',
  title: '이 게임 어땠나요?',
  intro: '막힌 곳, 재밌었던 곳, 고쳤으면 하는 곳 무엇이든 좋아요. 후속작 만들 때 꼭 읽을게요.',
  ratingLabel: '별점 (선택)',
  placeholder: '자유롭게 적어 주세요 (최대 1000자)',
  privacy: '남긴 의견은 게임을 고치는 데만 써요. 이름·연락처 같은 개인정보는 적지 말아 주세요.',
  submit: '보내기',
  sending: '보내는 중…',
  done: '고마워요! 잘 받았어요.',
  empty: '내용을 적어 주세요.',
  tooMany: '잠시 뒤에 다시 보내 주세요.',
  failed: '보내지 못했어요. 잠시 뒤에 다시 시도해 주세요.',
  close: '닫기',
};

