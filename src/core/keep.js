// 저장 지키기: 플레이어가 개발자 도구에서 저장 데이터를 지우거나 망가뜨린 뒤 새로고침해도 게임이 초기화되지 않게 한다.
// 4단계가 바로 그 Application 탭을 여는 퍼즐이라, "Clear site data" 를 누르거나 값을 잘못 고치기 쉽다.
//   - 쓸 때: localStorage + sessionStorage(사본) + 메모리 세 곳에
//   - 읽을 때: localStorage 가 비었거나 못 쓸 값이면 사본에서 되살린다
//   - 떠날 때(새로고침 포함): localStorage 가 비어 있으면 메모리 값을 다시 적어 둔다
// 값의 뜻은 모른다 (모양 검사는 부르는 쪽이 넘긴 parse 가 한다). DOM 이 없는 곳(selftest)에서도 불러올 수 있어야 한다.

/** @type {Map<string, string>} */
const memory = new Map();

const attempt = (fn) => {
  try {
    return fn();
  } catch {
    return undefined; // 저장소가 막힌 환경
  }
};

/** @param {string} key @param {string} raw */
export function keepSet(key, raw) {
  memory.set(key, raw);
  attempt(() => localStorage.setItem(key, raw));
  attempt(() => sessionStorage.setItem(key, raw));
}

export function keepRemove(key) {
  memory.delete(key);
  attempt(() => localStorage.removeItem(key));
  attempt(() => sessionStorage.removeItem(key));
}

/**
 * @template T
 * @param {string} key
 * @param {(raw: string) => T | null} parse 못 쓸 값이면 null (에러를 던져도 된다)
 * @returns {T | null} 어디에도 쓸 값이 없으면 null (망가진 저장분은 지운다)
 */
export function keepGet(key, parse) {
  const sources = [attempt(() => localStorage.getItem(key)), memory.get(key), attempt(() => sessionStorage.getItem(key))];
  for (const [i, raw] of sources.entries()) {
    if (typeof raw !== 'string') continue;
    const value = attempt(() => parse(raw));
    if (value === null || value === undefined) continue;
    if (i > 0 || memory.get(key) !== raw) keepSet(key, raw);
    return value;
  }
  keepRemove(key);
  return null;
}

/** 이 브라우저가 저장을 받아 주는지. false 면 새로고침하면 진행이 사라진다 */
export const canPersist = () =>
  attempt(() => {
    localStorage.setItem('f12escape:probe', '1');
    localStorage.removeItem('f12escape:probe');
    return true;
  }) === true;

/** main.js 가 한 번 부른다 */
export function guardStorage() {
  window.addEventListener('pagehide', () => {
    for (const [key, raw] of memory) {
      if (attempt(() => localStorage.getItem(key)) === null) attempt(() => localStorage.setItem(key, raw));
    }
  });
  // 저장이 아예 막힌 브라우저에서만: 새로고침하면 정말 다 사라지므로 브라우저 확인 창을 띄운다
  window.addEventListener('beforeunload', (e) => {
    if (memory.size && !canPersist()) e.preventDefault();
  });
}
