# 디자인 시스템

값은 [src/styles/tokens.css](../src/styles/tokens.css) 한 곳에만 있다. 견본은 개발 서버를 켜고 `/dev/design-system.html` (배포에는 안 나간다). 새 화면은 여기 있는 것으로 먼저 만들고, 없을 때만 토큰을 더한다.

## 1. 세계 네 개
플레이어가 "지금 어디에 있는지"를 색으로 안다. **한 화면에서 섞지 않는다.** 예외는 종이 하나로, 도서관의 밤 위에 놓인다.

| 세계 | 어디 | 토큰 | 느낌 |
|---|---|---|---|
| 터미널 | 시작 화면, 대사창, 장면, 시간선 연출 | `--bg` `--panel` `--fg` `--muted` `--accent` `--danger` | 검푸른 바탕, 앰버 하나만 강조 |
| 2016년 블로그 | 단계 화면 (`.game`) | 터미널과 **같은 이름**을 `.game` 이 밝게 다시 정한다 | 흰 바탕, 파란 링크, 각진 모서리 |
| 도서관의 밤 | 클리어 · 랭킹 · 게임오버 | `--lib-*` | 따뜻한 갈색 어둠 |
| 종이 | 영수증 · 순위표 | `--paper-*` `--shadow-paper` | 바랜 종이. 기울이고 그림자를 준다 |

색의 뜻
- `--accent`(앰버)는 "누를 것·제목". 한 화면에 채운 앰버 버튼은 하나(`.primary`).
- `--danger`(빨강)는 크롤러·오류·게임오버에만. 장식으로 쓰지 않는다.
- `--paper-stamp` 는 무효 도장에만. `--glitch-a/b` 는 글자를 두 색으로 어긋나게 겹칠 때만.

## 2. 글자
| 글꼴 | 쓰는 곳 |
|---|---|
| `--font-mono` 나눔고딕코딩 | 기본. 숫자·기록·코드·영수증 |
| `--font-read` 나눔고딕 | 도서관의 밤과 블로그의 읽는 글 |

크기는 `--fs-sm` 14 · `--fs-base` 16 · `--fs-lg` 20 · `--fs-xl` 제목. 시간·순위처럼 바뀌는 숫자는 `font-variant-numeric: tabular-nums`.

## 3. 간격 · 층
- 간격은 `--space-1`(4px) ~ `--space-7`(48px).
- `z-index` 는 `--z-scene`(이야기 장면) < `--z-modal`(창) < `--z-takeover`(시간선 연출). 숫자를 직접 적지 않는다.

## 4. 움직임
- 떠오르기는 `--ease-rise`, 빨려 들기는 `--ease-suck`(프롤로그와 시간선 연출이 같은 곡선을 쓴다).
- 긴 연출에는 건너뛰기 버튼과 Esc 가 있어야 한다.
- `prefers-reduced-motion: reduce` 에서는 회전·깜빡임·확대를 빼고, 이야기(문구와 결과)는 그대로 전한다.

## 5. 부품
| 부품 | 파일 | 메모 |
|---|---|---|
| 버튼 / `.primary` | base.css | |
| 영수증 화면 `renderReceipt` | [screens/clear.js](../src/screens/clear.js) | 클리어·게임오버 공용. `over: true` 면 시간·순위가 모두 `NULL`, 무효 도장, 까닭 목록 |
| 기록 칸 `.clear-stat` | base.css | 이름표 + 큰 숫자 |
| 대사창 | ui/dialogue.js | |
| 이야기 장면 | ui/interlude.js | |
| 시간선 연출 `playTimeLoop` | [ui/time-loop.js](../src/ui/time-loop.js) | `{ done, destroy }`. 개발 서버 `/?timeloop` 로 바로 본다 |

## 6. 규칙
1. 새 CSS 에 hex 를 적지 않는다 (꺼진 화면의 순수 검정 `#000` 만 예외). 필요하면 `tokens.css` 에 이름을 붙여 더한다.
2. 퍼즐 색은 이름이 같은 토큰(`--panel-2`, `--fg` …)만 쓴다. 그래야 블로그에서 자동으로 밝아진다.
3. 문구는 `src/content/` 에, 화면에는 `textContent` 로.
4. 클래스 이름에 `ad` `banner` `track` 같은 말을 쓰지 않는다 (CLAUDE.md 규칙 8).
