// 담당: 김씨 · 닉네임 검사. api/ 함수에서만 쓴다 (_lib 은 라우트가 아니다).
// 랭킹에 공개되는 이름이라 막는다. 욕설을 전부 잡을 수는 없으니, 흔한 것만 막고 나머지는 보이는 대로 지운다 (docs/operations.md 1절).

// 목록은 정규화된 형태(공백·기호 없이, 소문자)로 적는다. 이름 안에 "포함"되면 막는다.
// 평범한 말에 들어 있는 것은 넣지 않는다 (예: 시바 → 시바견, 씨바 → 날씨바라기, 졸라 → 졸라맨, 새끼 → 새끼고양이)
const BANNED = [
  '시발', '씨발', '씌발', '쓰발', '씨빨', '시빨', '씹', '개새', '지랄', '병신', '븅신', '빙신', '좆', '존나', '니애미', '니미럴', '느금마', '엿먹',
  'ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', 'ㅄ', 'ㅈㄹ', 'ㅗㅗ', 'ㅅㅣㅂㅏㄹ', 'ㅆㅣㅂㅏㄹ',
  'fuck', 'fuk', 'bitch', 'shit', 'cunt', 'asshole', 'nigger', 'nigga',
];

// 제작진으로 보이는 이름. 한글은 포함만 돼도, 영문은 숫자·기호를 뺀 전체가 같을 때만 막는다 (badminton 에 admin 이 들어 있다)
const STAFF_PARTS = ['운영자', '운영진', '관리자', '제작진'];
const STAFF_NAMES = ['admin', 'administrator', 'operator', 'staff', 'root'];

/** 전각 글자(ｆｕｃｋ)·꾸밈 글자(𝐟𝐮𝐜𝐤)를 보통 글자로. 한글 낱자(ㅅㅂ)는 NFKC 가 다른 문자로 바꿔서 건드리지 않는다 */
const plain = (text) => text.replace(/[^ㄱ-ㅣ]+/g, (part) => part.normalize('NFKC')).toLowerCase();

/** 이름을 저장할 모양으로 다듬는다: 앞뒤 공백 제거, 맥에서 풀어 쓴 한글(ㅎㅏㄴ)을 합치기 */
export const cleanNickname = (value) => String(value ?? '').normalize('NFC').trim();

/** 비속어가 들어 있으면 true */
export function hasProfanity(text) {
  const letters = plain(text).replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-z]/g, '');
  // 사이에 다른 글자를 끼운 것(시a발)도 잡으려고 한글만·영문만 남긴 것도 본다
  const views = [letters, letters.replace(/[a-z]/g, ''), letters.replace(/[^a-z]/g, '')];
  return BANNED.some((word) => views.some((view) => view.includes(word)));
}

/** 제작진을 사칭하는 이름이면 true */
export function looksLikeStaff(text) {
  const letters = plain(text).replace(/[^가-힣a-z]/g, '');
  return STAFF_PARTS.some((word) => letters.includes(word)) || STAFF_NAMES.includes(letters);
}

/** 눈에 안 보이거나 화면을 어지럽히는 글자가 있으면 true */
export function hasOddChar(text) {
  const bare = text.replace(/\uFE0F/g, ''); // 이모지 뒤에 붙는 표시. 이것만 보이지 않아도 괜찮다
  return (
    /\p{C}|\p{Default_Ignorable_Code_Point}|\u2800/u.test(bare) || // 제어 문자·폭 없는 공백·한글 채움 문자·빈 점자
    /[^\S ]/u.test(bare) || // 보통 띄어쓰기가 아닌 공백
    /[\u1100-\u11FF\uFFA1-\uFFDC]/.test(bare) || // 합쳐지지 않는 옛 낱자·반각 낱자 (욕설 검사를 피하는 데 쓰인다)
    /\p{M}{3}/u.test(bare) || // 위아래로 쌓여 옆 줄까지 번지는 부호. 태국어 등은 두 개까지 쓴다
    /^[\p{M}\s]*$/u.test(bare) // 보이는 글자가 하나도 없음
  );
}

/** 쓸 수 있는 이름인지 (cleanNickname 을 거친 값) */
export const isAllowedNickname = (name) => name.length >= 1 && name.length <= 16 && !hasOddChar(name) && !hasProfanity(name) && !looksLikeStaff(name);
