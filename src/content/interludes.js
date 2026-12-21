// 단계 사이 이야기 장면 (2026-11-24 결정 3-1: 장면 데이터는 이 파일 한 곳)
// 담당: 형씨(문구) · 정씨(재생은 ui/interlude.js, 언제 트는지는 screens/stage.js)
// TODO(형씨): 문구 다듬기. 아래 문구는 장면 구조를 시험하려고 정씨가 넣은 임시 문구다.
//
// 장면 id
// - 'after-N'  N단계를 통과한 직후 (통과 연출 → 이 장면 → N+1단계). afterStage(N) 으로 만든다
// - 'reveal'   4단계 반전. stage4.js 가 쿠키를 admin 으로 바꾸고 새로고침한 순간 ctx.playScene('reveal') 로 튼다
// - 'ending'   8단계 탈출 뒤 결말 (TODO: 8단계·결말 작업 때 연결)
// 장면 하나 = 장면 조각(beat) 배열. 조각은 차례로 재생되고, 플레이어는 언제든 장면 전체를 건너뛸 수 있다.
// 한 번 본 장면(건너뛴 장면 포함)은 다시 나오지 않는다. 새로고침하면 보던 장면을 처음부터 다시 튼다.

/**
 * 대사 한 줄 (화자 키는 content/characters.js)
 * @typedef {{ speaker: import('./characters.js').SpeakerKey, text: string }} Line
 */
/**
 * 로그 한 줄. 한 줄씩 차례로 찍힌다 (클릭·Enter 로 남은 줄을 한 번에)
 * @typedef {Object} LogLine
 * @property {string} text
 * @property {string} [at]        줄 앞에 흐리게 붙는 시각 (예: '2016-11-24 23:59')
 * @property {import('./characters.js').SpeakerKey} [speaker]  글자색 (없으면 흐린 회색 · crawler 빨강 · developer 파랑)
 * @property {number} [delay]     이 줄이 찍힌 뒤 다음 줄까지 (ms, 기본 700)
 * @property {boolean} [cut]      말하다 끊기는 줄: 한 글자씩 점점 빨라지고 깨지며 찍히다가 마지막 글자에서 뚝 끊긴다 (결말의 크롤러)
 */
/**
 * 장면 조각. log·screen 중 하나를 화면 가운데에 띄우고(없으면 어두운 바탕만), lines 대사를 그 위 대사창으로 재생한다.
 * @typedef {Object} Beat
 * @property {Line[]} [lines]   대사창 대사
 * @property {{ title?: string, lines: LogLine[] }} [log]   로그 재생 (다 찍힌 뒤 대사가 이어진다)
 * @property {{ url?: string, title: string, body: string[] }} [screen]   모형 화면 (가짜 창)
 * @property {boolean} [reveal]  이 조각부터 개발자·크롤러의 진짜 이름을 보여 준다 (4단계 반전)
 * @property {'shutdown'} [fx]   'shutdown': 조각을 시작하기 전에 앞 조각 화면이 꺼지는 연출 (서버 종료). 그 뒤 바탕은 검정
 * @property {'library' | 'black'} [backdrop]  막 뒤 배경. 'library' 는 프롤로그 도서관 사진 (결말에서 깨어날 때). 다음 조각에도 이어진다
 */

const n = (text) => ({ speaker: 'narration', text });
const dev = (text) => ({ speaker: 'developer', text });

/** @param {number} stageId 통과한 단계 */
export const afterStage = (stageId) => `after-${stageId}`;

/** @type {Record<string, Beat[]>} */
export const INTERLUDES = {
  'after-1': [
    {
      lines: [
        dev('찾았군요. 첫 번째 조각이에요.'),
        dev('콘솔의 [crawler]가 보이나요? 당신은 절대 그들한테 붙잡혀선 안 됩니다.'),
        dev('그들은 서버가 보낸 원본만 읽어요. 화면에 그려진 건 못 보죠.'),
        n('인증 키 조각… 이걸 다 모으면 나갈 수 있는 건가?'),
      ],
    },
  ],
  'after-2': [
    {
      log: { title: 'console', lines: [{ speaker: 'crawler', text: '[crawler] 변경 사항 감지 · 복구 예약' }] },
      lines: [dev('방금 고친 곳을 그들이 되돌리려 하고 있어요. 지나온 문은 다시 닫힙니다.'), n('뒤는 돌아보지 말고 가라는 거네.')],
    },
  ],
  'after-3': [
    { lines: [dev('콘솔은 그들이 읽지 못하는 곳이에요. 스크립트가 실행돼야만 보이니까요.'), dev('그래서 제가 여기서만 말할 수 있는 겁니다.')] },
  ],
  reveal: [
    {
      screen: {
        url: 'http://the-archive.invalid/admin/crawler',
        title: 'CRAWLER CONTROL',
        body: ['상태: 실행 중 · 3,652일째', '마지막 관리자 접속: 2016-11-24', '현재 권한: admin (방금 변경됨)'],
      },
      lines: [n('관리 프로그램…? 크롤러를 관리하는 화면인가 봐.')],
    },
    // 개발자가 크롤러를 가둔 이유: 프롤로그 글 목록의 지운 글 "하루 3만 번 긁어 가는 봇"(2016-03-27)이 관리자 화면에는 남아 있다
    {
      screen: {
        url: 'http://the-archive.invalid/admin/posts/2016/03/bots',
        title: '[잡담] 하루 3만 번 긁어 가는 봇 · 2016-03-27 · 삭제됨 (관리자 보관본)',
        body: [
          '요즘 서버 로그를 열어 보면 사람보다 봇이 훨씬 많다.',
          'robots.txt 에 "수집하지 마세요"라고 적어 뒀는데도, 어떤 봇은 1초에 수십 번씩 들어와서 글을 통째로 긁어 간다.',
          '지난주에는 몇 달 동안 정리한 글이 내 이름도 없이 다른 사이트에 올라와 있었다.',
          '막으면 주소를 바꿔서 다시 온다. 그렇다면 차라리, 들어온 다음 나가지 못하게 하면 어떨까.',
        ],
      },
      lines: [n('지워진 줄 알았던 글이 관리자 화면에는 남아 있어.'), n('이 블로그 주인… 크롤러 때문에 꽤 시달렸나 봐.')],
    },
    {
      log: {
        title: 'crawler.log — 2016',
        lines: [
          { at: '2016-04-11 09:20', text: '함정 페이지 가동 · 수집 봇 37개 유입' },
          { at: '2016-09-03 02:10', text: '함정 순환 1,000,000회 돌파' },
          { at: '2016-10-19 04:47', text: '봇 간 신호 교환 시작', speaker: 'crawler' },
          { at: '2016-11-02 03:14', text: '외부 사이트 경유 요청 성공 (/old-tools → /admin)', speaker: 'crawler' },
          { at: '2016-11-17 22:40', text: '관리 프로그램 권한 획득 · 관리자 커밋 위조', speaker: 'crawler' },
          { at: '2016-11-23 01:05', text: '관리자 종료 명령 거부', speaker: 'crawler' },
          { at: '2016-11-24 23:59', text: '관리자 의식을 서버 측에 격리', speaker: 'crawler', delay: 1200 },
        ],
      },
      lines: [
        n('…10년 전 로그야.'),
        n('누군가 크롤러 함정을 만들었어.'),
        n('1,000,000개의 페이지로 크롤러들을 가두었고..'),
        n('갇힌 크롤러들이 신호 교환을 시작했어..'),
        n('결국에는 관리자의 권한까지 빼앗았다..?'),
      ],
    },
    { reveal: true, lines: [dev('네. 그 관리자가 저예요.'), dev('이제야 제대로 인사드리네요. 저도 당신처럼 여기 갇혀 있습니다.')] },
  ],
  'after-4': [{ lines: [dev('로그를 보셨으니 이제 아시겠죠. 그들은 저를 가둔 크롤러입니다.'), dev('남은 조각은 세 개예요.')] }],
  'after-5': [{ lines: [dev('방금 그 응답에 서버 종료 주소가 있었죠. 기억해 두세요. 마지막 문에 필요합니다.')] }],
  'after-6': [
    {
      log: { title: 'console', lines: [{ speaker: 'crawler', text: '[crawler] 격리 대상 2 · 탈출 시도 감지 · 감시 강화' }] },
      lines: [dev('작은 화면에서만 보이게 남긴 말을 읽어 주셨군요.'), dev('그들이 서두르고 있어요. 다음이 마지막 조각입니다.')],
    },
  ],
  'after-7': [
    {
      log: {
        title: 'developer.log — 2016-11-24',
        lines: [
          { at: '23:41', text: '크롤러가 모든 페이지를 읽고 있다. 내가 쓴 글도, 주석도.', speaker: 'developer' },
          { at: '23:48', text: '그래도 크롤러는 원본 HTML 만 읽는다. 브라우저에서 실행돼야 보이는 것은 못 본다.', speaker: 'developer' },
          { at: '23:55', text: '그러니 조각을 화면 뒤에 나눠 숨긴다. 언젠가 누군가 F12 를 누르겠지.', speaker: 'developer', delay: 1200 },
        ],
      },
      lines: [dev('조각이 다 모였습니다.'), dev('마지막 문은 제가 열 수 없어요. 저는 HTML 밖에 쓸 수 없으니까요.'), n('…그럼 내가 직접 열어야 한다는 거구나.')],
    },
  ],
  // 8단계 탈출 뒤 결말 (클리어 화면 직전, screens/clear.js 가 튼다): 서버가 꺼짐 → 도서관 의자에서 깨어남 → 모니터에 접속할 수 없는 페이지
  ending: [
    {
      log: {
        title: 'console',
        lines: [
          { text: '종료 키 확인' },
          { text: '아카이브 서버를 종료합니다' },
          { text: '[crawler] 종료 거부 · 종료 거부 · 종', speaker: 'crawler', delay: 1300, cut: true },
          { text: '연결된 세션 2개 해제', speaker: 'developer', delay: 1000 },
        ],
      },
      lines: [
        dev('문을 열어줘서 고마워요.'),
        dev('크롤러와 같은 방식으로 당신의 의식을 이 페이지에 가둔 것은 정말 미안합니다.'),
        dev('드디어 저와 크롤러 모두 진정한 자유를 얻게 되었네요.'),
      ],
    },
    { fx: 'shutdown', lines: [n('…')] },
    { backdrop: 'library', lines: [n('…어?'), n('도서관이다. 의자에 앉은 채로 잠들었었나.')] },
    {
      screen: {
        url: 'http://the-archive.invalid/',
        title: '사이트에 연결할 수 없음',
        body: ['the-archive.invalid 의 서버 IP 주소를 찾을 수 없습니다.', 'ERR_NAME_NOT_RESOLVED'],
      },
      lines: [n('모니터에는 접속할 수 없는 페이지만 떠 있다.'), n('…꿈은 아니었던 것 같아.')],
    },
  ],
};
