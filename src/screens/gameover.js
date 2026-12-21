// 담당: 정씨 · 게임오버 화면 (시간 조작이 드러난 판). 클리어 화면과 같은 영수증 UI 에 기록만 전부 NULL 이다.
// 화면은 screens/clear.js 의 renderReceipt 가 그린다. 문구는 content/story.js 의 GAME_OVER.
import { loadProgress } from '../core/state.js';
import { renderReceipt } from './clear.js';

export function renderGameOver(root, { go }) {
  const p = loadProgress();
  if (!p?.gameOver) return go('start');
  return renderReceipt(root, { go, p, over: true });
}
