// 虛擬鍵盤。按鍵位置是 QWERTY 實體鍵盤排列；
// 每個鍵上的聲母/韻母提示由 keyboardLabels(scheme) 算出，不寫死。

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

/**
 * @param {HTMLElement} container
 * @param {Object<string, {initials: string[], finals: string[]}>} labels
 * @param {(key: string) => void} onPress 點擊虛擬鍵時呼叫
 */
export function createKeyboard(container, labels, onPress) {
  container.innerHTML = '';
  container.classList.add('keyboard');
  const keyEls = {};

  for (const row of ROWS) {
    const rowEl = document.createElement('div');
    rowEl.className = 'kb-row';
    for (const key of row) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'kb-key';
      el.dataset.key = key;

      const letter = document.createElement('span');
      letter.className = 'kb-letter';
      letter.textContent = key.toUpperCase();
      el.append(letter);

      const info = labels[key];
      if (info?.initials.length) {
        const ini = document.createElement('span');
        ini.className = 'kb-hint kb-initial';
        ini.textContent = info.initials.join(' ');
        el.append(ini);
      }
      if (info?.finals.length) {
        const fin = document.createElement('span');
        fin.className = 'kb-hint kb-final';
        fin.textContent = info.finals.join(' ');
        el.append(fin);
      }

      el.addEventListener('click', () => onPress(key));
      keyEls[key] = el;
      rowEl.append(el);
    }
    container.append(rowEl);
  }

  return {
    setHints(show) {
      container.classList.toggle('hide-hints', !show);
    },
    /** 標記按鍵狀態：'pressed' | 'correct' | 'wrong' | 'answer' */
    mark(key, state) {
      keyEls[key]?.classList.add(`is-${state}`);
    },
    clear() {
      for (const el of Object.values(keyEls)) {
        el.classList.remove('is-pressed', 'is-correct', 'is-wrong', 'is-answer');
      }
    },
  };
}
