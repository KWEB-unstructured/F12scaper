// 담당: 정씨 · 랭킹 (순위표, 내 순위, 힌트 0개 배지)
// 클리어 화면과 같은 어두운 도서관 색(.clear-page 토큰)에, 영수증과 같은 종이 순위표를 올린다.
import { getRanking } from '../core/api.js';
import { loadProgress } from '../core/state.js';
import { formatDuration } from '../core/format.js';
import { CLEAR } from '../content/story.js';

export function renderRanking(root, { go }) {
  root.innerHTML = `
    <section class="clear-page rank-page">
      <div class="rank-wrap">
        <header class="rank-head">
          <h1>랭킹</h1>
        </header>
        <p class="rank-mine" data-mine hidden></p>
        <section class="rank-sheet">
          <p class="rank-sheet-title">중앙도서관 열람실 퇴실 순위</p>
          <p class="rank-sheet-sub">기록 = 걸린 시간 + 도움말 감점</p>
          <hr />
          <p class="rank-status" data-status>불러오는 중...</p>
          <table class="rank-table" hidden>
            <thead><tr><th>순위</th><th>닉네임</th><th>기록</th><th>힌트</th></tr></thead>
            <tbody></tbody>
          </table>
        </section>
        <div class="rank-actions">
          <button type="button" class="primary" data-back></button>
        </div>
      </div>
    </section>`;

  const $ = (sel) => root.querySelector(sel);
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const saved = loadProgress();
  const over = saved?.gameOver === true;
  const result = over ? null : saved?.result;
  const myRank = result?.rank;

  // 내 기록이 있으면 표 위에 한 줄로 보여 준다
  if (result) {
    $('[data-mine]').textContent = `내 기록 · ${myRank ? `${myRank}위` : CLEAR.rankNoneMine} · ${formatDuration(result.finalTime)}`;
    $('[data-mine]').hidden = false;
  }

  const back = $('[data-back]');
  back.textContent = result || over ? '내 기록으로 돌아가기' : '처음 화면으로';
  back.addEventListener('click', () => go(over ? 'gameover' : result ? 'clear' : 'start'));

  let alive = true;
  getRanking()
    .then(({ rankings }) => {
      if (!alive) return;
      $('tbody').replaceChildren(
        ...rankings.map((r) => {
          const tr = document.createElement('tr');
          if (r.rank === myRank) tr.className = 'mine';
          if (r.rank <= 3) tr.classList.add('is-top');
          const hint =
            r.hintsUsed === 0 ? make('span', { className: 'rank-badge', textContent: '노힌트' }) : String(r.hintsUsed);
          const cells = [String(r.rank), r.nickname, formatDuration(r.finalTime), hint];
          tr.append(
            ...cells.map((v) => {
              const td = document.createElement('td');
              td.append(v); // 닉네임은 사용자가 적은 글자라 textContent 로만 들어간다
              return td;
            }),
          );
          return tr;
        }),
      );
      $('table').hidden = rankings.length === 0;
      $('[data-status]').hidden = rankings.length > 0;
      $('[data-status]').textContent = '아직 기록이 없습니다.';
    })
    .catch(() => {
      if (alive) $('[data-status]').textContent = '랭킹을 불러오지 못했습니다.';
    });

  return () => {
    alive = false;
  };
}
