(function () {
  const FLASH_MS = 100;
  const GAP_MS = 3000;

  const CODES = [98, 102, 114, 69, 64, 94];

  let box = null;
  let nextTimer = null;
  let hideTimer = null;
  let flashCount = 0;

  function maskAt(index) {
    return (index * 7 + 13) & 63;
  }

  function assembleParts(codes) {
    let result = '';
    for (let i = 0; i < codes.length; i++) {
      result += String.fromCharCode(codes[i] ^ maskAt(i));
    }
    return result;
  }

  const DECOY_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

  function makeDecoy(length, realValue) {
    let result = '';
    do {
      result = '';
      for (let i = 0; i < length; i++) {
        result += DECOY_CHARS[Math.floor(Math.random() * DECOY_CHARS.length)];
      }
    } while (result === realValue);
    return result;
  }

  function showFlash(value) {
    box.textContent = value;
    box.style.opacity = '1';
    hideTimer = setTimeout(function () {
      box.textContent = '신호 대기 중... (' + flashCount + '회 수신)';
      box.style.opacity = '0.45';
    }, FLASH_MS);
  }

  function flashOnce() {
    flashCount += 1;
    const flashValue = assembleParts(CODES);
    const decoyValue = makeDecoy(flashValue.length, flashValue);
    showFlash(decoyValue); // 화면에 뜨는 건 전부 그들이 읽어 가요. 진짜는 화면에 나가기 전에 멈춰야 볼 수 있어요.
    nextTimer = setTimeout(flashOnce, GAP_MS);
  }

  function stop() {
    clearTimeout(nextTimer);
    clearTimeout(hideTimer);
    box = null;
  }

  function start(target) {
    stop();
    box = target;
    box.textContent = '신호 대기 중...';
    box.style.opacity = '0.45';
    nextTimer = setTimeout(flashOnce, 1500);
  }

  window.stage7Flash = { start: start, stop: stop };
})();