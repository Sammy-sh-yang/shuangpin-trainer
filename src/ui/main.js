import './style.css';
import scheme from '../../schemes/xiaohe.json';
import { SYLLABLES } from '../syllables.js';
import { WORDS } from '../words.js';
import {
  buildL1Items, buildL2Items, buildL3Items, checkAnswer, pickNext,
  emptyStats, recordResult, summarize, keyboardLabels, formatKeys,
} from '../practice.js';
import { loadState, saveState } from './storage.js';
import { createKeyboard } from './keyboard.js';

const NEXT_DELAY_CORRECT = 300;
const NEXT_DELAY_WRONG = 1500;

const LEVELS = {
  L1: { title: 'L1 韻母 → 按鍵', hint: '看韻母，按出它在小鶴雙拼的鍵', items: buildL1Items(scheme) },
  L2: { title: 'L2 音節 → 兩鍵', hint: '看音節，打出聲母鍵＋韻母鍵', items: buildL2Items(scheme, SYLLABLES) },
  L3: { title: 'L3 詞組', hint: '看詞組，依序打出每個字的雙拼（一個字兩鍵）', items: buildL3Items(scheme, WORDS) },
};

const storage = typeof localStorage !== 'undefined' ? localStorage : null;
const state = loadState(storage);
if (!LEVELS[state.settings.level]) state.settings.level = 'L1';
const session = Object.fromEntries(Object.keys(LEVELS).map((lv) => [lv, emptyStats()]));

let current = null; // 目前題目
let typed = '';
let shownAt = 0;
let locked = false;
let lastId = null;

document.querySelector('#app').innerHTML = `
  <header>
    <h1>雙拼練習器 <small>${scheme.name}</small></h1>
    <nav class="levels">
      ${Object.entries(LEVELS).map(([id, lv]) => `<button type="button" data-level="${id}">${lv.title}</button>`).join('')}
    </nav>
  </header>
  <main>
    <p class="level-hint"></p>
    <section class="card">
      <div class="prompt"></div>
      <div class="typed"></div>
      <div class="feedback"></div>
    </section>
    <div class="kb"></div>
    <label class="toggle"><input type="checkbox" class="hints-toggle"> 鍵盤上顯示鍵位提示</label>
    <section class="stats">
      <table>
        <thead><tr><th></th><th>題數</th><th>正確率</th><th>平均反應時間</th></tr></thead>
        <tbody>
          <tr><th>本次</th><td data-s="session-n"></td><td data-s="session-acc"></td><td data-s="session-ms"></td></tr>
          <tr><th>累計</th><td data-s="total-n"></td><td data-s="total-acc"></td><td data-s="total-ms"></td></tr>
        </tbody>
      </table>
      <button type="button" class="reset">清除這一關的累計紀錄</button>
    </section>
  </main>
`;

const $ = (sel) => document.querySelector(sel);
const keyboard = createKeyboard($('.kb'), keyboardLabels(scheme), handleKey);

function levelStats(level) {
  state.stats[scheme.id] ??= {};
  return state.stats[scheme.id][level] ?? emptyStats();
}

function formatAcc(s) {
  return s.accuracy === null ? '—' : `${(s.accuracy * 100).toFixed(1)}%`;
}
function formatMs(s) {
  return s.avgMs === null ? '—' : `${(s.avgMs / 1000).toFixed(2)} 秒`;
}

function renderStats() {
  const level = state.settings.level;
  const s = summarize(session[level]);
  const t = summarize(levelStats(level));
  const set = (k, v) => { document.querySelector(`[data-s="${k}"]`).textContent = v; };
  set('session-n', s.attempts); set('session-acc', formatAcc(s)); set('session-ms', formatMs(s));
  set('total-n', t.attempts); set('total-acc', formatAcc(t)); set('total-ms', formatMs(t));
}

function renderTyped() {
  const len = current.answer.length;
  $('.typed').textContent = current.pinyin
    ? formatKeys(typed, len)
    : Array.from({ length: len }, (_, i) => (typed[i] ?? '_').toUpperCase()).join(' ');
}

function nextQuestion() {
  const level = state.settings.level;
  const { items } = LEVELS[level];
  current = pickNext(items, levelStats(level).items, Math.random, lastId);
  lastId = current.id;
  typed = '';
  locked = false;
  keyboard.clear();
  $('.prompt').textContent = current.prompt;
  $('.feedback').textContent = '';
  $('.feedback').className = 'feedback';
  renderTyped();
  shownAt = performance.now();
}

function finishAnswer() {
  const ms = performance.now() - shownAt;
  const ok = checkAnswer(current, typed);
  const level = state.settings.level;

  session[level] = recordResult(session[level], current.id, ok, ms);
  state.stats[scheme.id][level] = recordResult(levelStats(level), current.id, ok, ms);
  saveState(storage, state);
  renderStats();

  locked = true;
  keyboard.clear();
  if (ok) {
    for (const k of current.answer) keyboard.mark(k, 'correct');
    $('.feedback').textContent = `✓ ${(ms / 1000).toFixed(2)} 秒${current.pinyin ? `（${current.pinyin}）` : ''}`;
    $('.feedback').className = 'feedback ok';
  } else {
    for (const k of typed) keyboard.mark(k, 'wrong');
    for (const k of current.answer) keyboard.mark(k, 'answer');
    $('.feedback').textContent = current.pinyin
      ? `✗ ${current.pinyin} → ${formatKeys(current.answer, current.answer.length)}`
      : `✗ 正確答案：${current.answer.toUpperCase()}`;
    $('.feedback').className = 'feedback ng';
  }
  setTimeout(nextQuestion, ok ? NEXT_DELAY_CORRECT : NEXT_DELAY_WRONG);
}

function handleKey(key) {
  if (locked || !current) return;
  if (key === 'Backspace') {
    typed = typed.slice(0, -1);
    keyboard.clear();
    for (const k of typed) keyboard.mark(k, 'pressed');
    renderTyped();
    return;
  }
  typed += key;
  keyboard.mark(key, 'pressed');
  renderTyped();
  if (typed.length >= current.answer.length) finishAnswer();
}

function setLevel(level) {
  state.settings.level = level;
  saveState(storage, state);
  for (const btn of document.querySelectorAll('[data-level]')) {
    btn.classList.toggle('active', btn.dataset.level === level);
  }
  $('.level-hint').textContent = LEVELS[level].hint;
  lastId = null;
  renderStats();
  nextQuestion();
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target instanceof HTMLInputElement) return;
  if (e.key === 'Backspace') { e.preventDefault(); handleKey('Backspace'); return; }
  const k = e.key.toLowerCase();
  if (/^[a-z]$/.test(k)) { e.preventDefault(); handleKey(k); }
});

for (const btn of document.querySelectorAll('[data-level]')) {
  btn.addEventListener('click', () => { btn.blur(); setLevel(btn.dataset.level); });
}

const hintsToggle = $('.hints-toggle');
hintsToggle.checked = state.settings.showHints;
keyboard.setHints(state.settings.showHints);
hintsToggle.addEventListener('change', () => {
  state.settings.showHints = hintsToggle.checked;
  keyboard.setHints(hintsToggle.checked);
  saveState(storage, state);
  hintsToggle.blur();
});

$('.reset').addEventListener('click', () => {
  const level = state.settings.level;
  if (!window.confirm(`確定清除 ${level} 的累計紀錄？（錯題加權也會重置）`)) return;
  state.stats[scheme.id][level] = emptyStats();
  saveState(storage, state);
  renderStats();
});

setLevel(state.settings.level);
