import './style.css';
import scheme from '../../schemes/xiaohe.json';
import { SYLLABLES } from '../syllables.js';
import { WORDS } from '../words.js';
import { SENTENCES } from '../sentences.js';
import {
  buildL1Items, buildL2Items, buildL3Items, buildL4Items, checkAnswer, pickNext,
  emptyStats, recordResult, summarize, keyboardLabels, formatKeys,
} from '../practice.js';
import { makeRecord, recordSpeed, summarizeRecords, addRecord, bestCpm, dailySummary } from '../speed.js';
import { loadState, saveState } from './storage.js';
import { createKeyboard } from './keyboard.js';

const NEXT_DELAY_CORRECT = 300;
const NEXT_DELAY_WRONG = 1500;
const NEXT_DELAY_SENTENCE = 1500;

const LEVELS = {
  L1: { title: 'L1 韻母 → 按鍵', hint: '看韻母，按出它在小鶴雙拼的鍵', items: buildL1Items(scheme) },
  L2: { title: 'L2 音節 → 兩鍵', hint: '看音節，打出聲母鍵＋韻母鍵', items: buildL2Items(scheme, SYLLABLES) },
  L3: { title: 'L3 詞組', hint: '看詞組，依序打出每個字的雙拼（一個字兩鍵）', items: buildL3Items(scheme, WORDS) },
  L4: {
    title: 'L4 短句連打',
    hint: '整句連續打完；打錯的鍵不會輸入，會提示該字的拼音。計時從第一個按鍵開始',
    items: buildL4Items(scheme, SENTENCES),
    sentence: true,
  },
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
// L4 狀態
let pos = 0; // 已正確輸入的按鍵數
let errors = 0;
let firstKeyAt = null;
let sessionRecords = [];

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
    <section class="speed" hidden>
      <table>
        <thead><tr><th></th><th>句數</th><th>字/分</th><th>鍵/分</th><th>正確率</th></tr></thead>
        <tbody>
          <tr><th>本次</th><td data-v="session-n"></td><td data-v="session-cpm"></td><td data-v="session-kpm"></td><td data-v="session-acc"></td></tr>
          <tr><th>累計</th><td data-v="total-n"></td><td data-v="total-cpm"></td><td data-v="total-kpm"></td><td data-v="total-acc"></td></tr>
        </tbody>
      </table>
      <p class="best">單句最快：<span data-v="best"></span></p>
      <h2>每日紀錄（最近 14 天）</h2>
      <table class="daily">
        <thead><tr><th>日期</th><th>句數</th><th>字/分</th><th>鍵/分</th><th>正確率</th></tr></thead>
        <tbody></tbody>
      </table>
      <button type="button" class="reset-speed">清除 L4 速度紀錄</button>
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

function history() {
  return state.history[scheme.id] ?? [];
}

const fmtNum = (v) => (v === null ? '—' : v.toFixed(1));
const fmtPct = (v) => (v === null ? '—' : `${(v * 100).toFixed(1)}%`);

function renderSpeed() {
  const set = (k, v) => { document.querySelector(`[data-v="${k}"]`).textContent = v; };
  const s = summarizeRecords(sessionRecords);
  const t = summarizeRecords(history());
  set('session-n', s.count); set('session-cpm', fmtNum(s.cpm)); set('session-kpm', fmtNum(s.kpm)); set('session-acc', fmtPct(s.accuracy));
  set('total-n', t.count); set('total-cpm', fmtNum(t.cpm)); set('total-kpm', fmtNum(t.kpm)); set('total-acc', fmtPct(t.accuracy));
  const best = bestCpm(history());
  set('best', best === null ? '—' : `${best.toFixed(1)} 字/分`);
  const tbody = $('.daily tbody');
  tbody.replaceChildren();
  for (const d of dailySummary(history(), 14)) {
    const tr = document.createElement('tr');
    for (const v of [d.date, d.count, fmtNum(d.cpm), fmtNum(d.kpm), fmtPct(d.accuracy)]) {
      const td = document.createElement('td');
      td.textContent = v;
      tr.append(td);
    }
    tbody.append(tr);
  }
}

function renderSentence() {
  const done = Math.floor(pos / 2); // 每個字兩鍵
  const prompt = $('.prompt');
  prompt.replaceChildren();
  current.chars.forEach((c, i) => {
    const span = document.createElement('span');
    span.textContent = c.char;
    span.className = i < done ? 'ch done' : i === done ? 'ch current' : 'ch';
    prompt.append(span);
  });
  $('.typed').textContent = formatKeys(current.answer.slice(0, pos), current.answer.length);
}

function renderTyped() {
  if (LEVELS[state.settings.level].sentence) { renderSentence(); return; }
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
  pos = 0;
  errors = 0;
  firstKeyAt = null;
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

function finishSentence(lastKeyAt) {
  locked = true;
  const rec = makeRecord({
    t: Date.now(),
    chars: current.chars.length,
    keys: current.answer.length,
    errors,
    ms: lastKeyAt - firstKeyAt,
  });
  sessionRecords = addRecord(sessionRecords, rec);
  state.history[scheme.id] = addRecord(history(), rec);
  saveState(storage, state);
  renderSpeed();
  const sp = recordSpeed(rec);
  keyboard.clear();
  $('.feedback').textContent = `✓ ${rec.chars} 字，${fmtNum(sp.cpm)} 字/分，正確率 ${fmtPct(sp.accuracy)}`;
  $('.feedback').className = 'feedback ok';
  setTimeout(nextQuestion, NEXT_DELAY_SENTENCE);
}

function handleSentenceKey(key) {
  if (key === 'Backspace') return; // 打錯的鍵不會輸入，所以不需要倒退
  const now = performance.now();
  firstKeyAt ??= now;
  const expected = current.answer[pos];
  keyboard.clear();
  if (key === expected) {
    pos += 1;
    keyboard.mark(key, 'pressed');
    $('.feedback').textContent = '';
    $('.feedback').className = 'feedback';
    renderSentence();
    if (pos >= current.answer.length) finishSentence(now);
    return;
  }
  errors += 1;
  const c = current.chars[Math.floor(pos / 2)];
  keyboard.mark(key, 'wrong');
  keyboard.mark(expected, 'answer');
  $('.feedback').textContent = `✗ ${c.char} ${c.pinyin} → ${c.keys.toUpperCase()}`;
  $('.feedback').className = 'feedback ng';
}

function handleKey(key) {
  if (locked || !current) return;
  if (LEVELS[state.settings.level].sentence) { handleSentenceKey(key); return; }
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
  const sentence = Boolean(LEVELS[level].sentence);
  $('.stats').hidden = sentence;
  $('.speed').hidden = !sentence;
  $('.card').classList.toggle('sentence', sentence);
  lastId = null;
  renderStats();
  renderSpeed();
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

$('.reset-speed').addEventListener('click', () => {
  if (!window.confirm('確定清除 L4 的速度紀錄？')) return;
  state.history[scheme.id] = [];
  sessionRecords = [];
  saveState(storage, state);
  renderSpeed();
});

setLevel(state.settings.level);
