// P2 練習邏輯：出題、錯題加權、統計。純函式，不碰 DOM、不碰 localStorage。
// 所有答案都由 scheme（schemes/*.json）算出，不寫死任何鍵位。

import { syllableToKeys } from './shuangpin.js';

/** 把程式內部的 v 寫法轉回顯示用的 ü（v → ü、ve → üe、lv → lü）。 */
export function displayPinyin(text) {
  return text.replace(/v/g, 'ü');
}

/**
 * L1 題庫：每個韻母一題，答案是一個按鍵。
 * @returns {{id: string, prompt: string, answer: string}[]}
 */
export function buildL1Items(scheme) {
  if (!scheme || !scheme.finals) throw new Error('scheme must have finals');
  return Object.entries(scheme.finals).map(([final, key]) => ({
    id: final,
    prompt: displayPinyin(final),
    answer: key,
  }));
}

/**
 * L2 題庫：每個音節一題，答案是兩個按鍵。
 * @param {string[]} syllables 音節清單（可用 ü 或 v）
 * @returns {{id: string, prompt: string, answer: string}[]}
 */
export function buildL2Items(scheme, syllables) {
  if (!Array.isArray(syllables)) throw new Error('syllables must be an array');
  return syllables.map((syl) => {
    const id = syl.replace(/ü/g, 'v');
    return { id, prompt: displayPinyin(id), answer: syllableToKeys(id, scheme) };
  });
}

/**
 * L3 題庫：每個詞組一題，答案是每個音節的兩鍵接起來（例如「銀行」→ "ybhh"）。
 * @param {[string, string][]} words [詞組, 以空格分開的拼音] 清單
 * @returns {{id: string, prompt: string, pinyin: string, answer: string}[]}
 */
export function buildL3Items(scheme, words) {
  if (!Array.isArray(words)) throw new Error('words must be an array');
  return words.map(([text, pinyin]) => {
    const syllables = pinyin.trim().split(/\s+/);
    if ([...text].length !== syllables.length) {
      throw new Error(`"${text}" has ${[...text].length} characters but ${syllables.length} syllables`);
    }
    return {
      id: text,
      prompt: text,
      pinyin: displayPinyin(syllables.join(' ').replace(/ü/g, 'v')),
      answer: syllables.map((syl) => syllableToKeys(syl, scheme)).join(''),
    };
  });
}

/**
 * L4 題庫：每個短句一題。句子以空格分詞，顯示時去掉空格。
 * chars 是每個字的資訊（字、拼音、兩鍵），answer 是整句的按鍵接起來。
 * @param {[string, string][]} sentences [以空格分詞的句子, 以空格分開的拼音] 清單
 * @returns {{id: string, prompt: string, chars: {char: string, pinyin: string, keys: string}[], answer: string}[]}
 */
export function buildL4Items(scheme, sentences) {
  if (!Array.isArray(sentences)) throw new Error('sentences must be an array');
  return sentences.map(([text, pinyin]) => {
    const chars = [...text.replace(/\s+/g, '')];
    const syllables = pinyin.trim().split(/\s+/).map((syl) => syl.replace(/ü/g, 'v'));
    if (chars.length !== syllables.length) {
      throw new Error(`"${text}" has ${chars.length} characters but ${syllables.length} syllables`);
    }
    const items = chars.map((char, i) => ({
      char,
      pinyin: displayPinyin(syllables[i]),
      keys: syllableToKeys(syllables[i], scheme),
    }));
    const prompt = chars.join('');
    return { id: prompt, prompt, chars: items, answer: items.map((c) => c.keys).join('') };
  });
}

/**
 * 顯示已輸入的按鍵：大寫、未輸入的位置用 _，每兩鍵（一個音節）一組。
 * 例如 formatKeys('ybh', 4) → "YB H_"。
 */
export function formatKeys(typed, length) {
  const chars = Array.from({ length }, (_, i) => (typed[i] ?? '_').toUpperCase());
  const groups = [];
  for (let i = 0; i < chars.length; i += 2) groups.push(chars.slice(i, i + 2).join(''));
  return groups.join(' ');
}

/** 判斷使用者輸入是否正確（不分大小寫）。 */
export function checkAnswer(item, input) {
  return typeof input === 'string' && input.toLowerCase() === item.answer;
}

/**
 * 錯題加權：權重 = 1 + 4 × 平滑後的錯誤率。
 * 沒練過的題目錯誤率視為 0.5（權重 3），讓新題目也會被抽到；
 * 一直答對的題目權重趨近 1，常錯的趨近 5。
 * @param {{attempts: number, wrong: number}|undefined} stat
 */
export function itemWeight(stat) {
  const attempts = stat?.attempts ?? 0;
  const wrong = stat?.wrong ?? 0;
  const errorRate = (wrong + 0.5) / (attempts + 1);
  return 1 + 4 * errorRate;
}

/**
 * 依權重抽下一題；題目多於一題時不會連續抽到同一題。
 * @param {{id: string}[]} items
 * @param {Object<string, {attempts: number, wrong: number}>} itemStats
 * @param {() => number} rng 回傳 [0, 1) 的亂數函式（測試時可注入）
 * @param {string|null} lastId 上一題的 id
 */
export function pickNext(items, itemStats = {}, rng = Math.random, lastId = null) {
  if (!Array.isArray(items) || items.length === 0) throw new Error('items must be a non-empty array');
  const pool = items.length > 1 ? items.filter((it) => it.id !== lastId) : items;
  const weights = pool.map((it) => itemWeight(itemStats[it.id]));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r < 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/** 空的統計資料。 */
export function emptyStats() {
  return { attempts: 0, correct: 0, totalMs: 0, items: {} };
}

/**
 * 記錄一次作答，回傳新的統計物件（不修改傳入的物件）。
 * @param {ReturnType<typeof emptyStats>} stats
 * @param {string} id 題目 id
 * @param {boolean} correct
 * @param {number} ms 反應時間（毫秒）
 */
export function recordResult(stats, id, correct, ms) {
  if (!Number.isFinite(ms) || ms < 0) throw new Error('ms must be a non-negative number');
  const base = stats ?? emptyStats();
  const prev = base.items?.[id] ?? { attempts: 0, wrong: 0, totalMs: 0 };
  return {
    attempts: base.attempts + 1,
    correct: base.correct + (correct ? 1 : 0),
    totalMs: base.totalMs + ms,
    items: {
      ...base.items,
      [id]: {
        attempts: prev.attempts + 1,
        wrong: prev.wrong + (correct ? 0 : 1),
        totalMs: prev.totalMs + ms,
      },
    },
  };
}

/**
 * 統計摘要：正確率（0–1）與平均反應時間（毫秒）。沒有作答時兩者為 null。
 */
export function summarize(stats) {
  if (!stats || stats.attempts === 0) return { attempts: 0, accuracy: null, avgMs: null };
  return {
    attempts: stats.attempts,
    accuracy: stats.correct / stats.attempts,
    avgMs: stats.totalMs / stats.attempts,
  };
}

/**
 * 虛擬鍵盤每個鍵要顯示的提示：從 scheme 反查。
 * 只列出跟按鍵字母不同的聲母與韻母（例如 v 鍵顯示 zh、ui）。
 * @returns {Object<string, {initials: string[], finals: string[]}>}
 */
export function keyboardLabels(scheme) {
  const labels = {};
  const add = (key, kind, text) => {
    labels[key] ??= { initials: [], finals: [] };
    if (!labels[key][kind].includes(text)) labels[key][kind].push(text);
  };
  for (const [ini, key] of Object.entries(scheme.initials)) {
    if (ini !== key) add(key, 'initials', ini);
  }
  for (const [fin, key] of Object.entries(scheme.finals)) {
    if (fin !== key) add(key, 'finals', displayPinyin(fin));
  }
  return labels;
}
