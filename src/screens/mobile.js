// 담당: 정씨 · 모바일 안내 (PC 접속 안내 한 줄)
// 시작 화면과 같은 흐린 도서관 배경 위에 안내 한 줄만 둔다.
import { BACKDROP } from './start.js';

export function isMobileDevice() {
  const ua = navigator.userAgent;
  // iPadOS 는 Mac 으로 자신을 소개하므로 터치 지원 여부로 한 번 더 본다.
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function renderMobile(root) {
  root.innerHTML = `
    ${BACKDROP}
    <section class="mobile-screen">
      <h1>PC에서 접속해주세요.</h1>
    </section>`;
}
