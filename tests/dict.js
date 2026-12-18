// 測試共用：讀 docs/luna_pinyin.dict.yaml，並依 docs/words-source.md 的規則驗證詞組拼音。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** 讀字典：分成「多字詞」與「單字」兩張表，值是 [{ code, weight }]。 */
export function loadDict() {
  const path = fileURLToPath(new URL('../docs/luna_pinyin.dict.yaml', import.meta.url));
  const words = new Map();
  const chars = new Map();
  let body = false;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (line === '...') { body = true; continue; }
    if (!body || !line || line.startsWith('#')) continue;
    const [text, code, weight] = line.split('\t');
    if (!code) continue;
    const map = [...text].length === 1 ? chars : words;
    if (!map.has(text)) map.set(text, []);
    map.get(text).push({ code, weight: weight ? parseFloat(weight) : null });
  }
  return { words, chars };
}

export const toV = (p) => p.replace(/ü/g, 'v');

/**
 * 驗證一個詞（或單字）的拼音（規則見 docs/words-source.md）：
 * 1. 字典有這個詞：拼音必須等於字典列的其中一個讀音。
 * 2. 字典沒有這個詞：每個字的讀音都要在字典裡；
 *    若該字有多個讀音，這個讀音必須是權重最高的、且權重 ≥ 90%，否則視為無法判定（失敗）。
 * 回傳 null 表示通過，否則回傳原因。
 */
export function checkWord(dict, text, pinyin) {
  const p = toV(pinyin);
  if (dict.words.has(text)) {
    const codes = dict.words.get(text).map((e) => e.code);
    return codes.includes(p) ? null : `字典讀音 ${codes.join(' | ')}`;
  }
  const syls = p.split(' ');
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const entries = dict.chars.get(chars[i]) ?? [];
    const hit = entries.find((e) => e.code === syls[i]);
    if (!hit) return `「${chars[i]}」字典沒有讀音 ${syls[i]}`;
    if (entries.length > 1) {
      const max = Math.max(...entries.map((e) => e.weight ?? -1));
      if (hit.weight === null || hit.weight < 90 || hit.weight < max) {
        return `「${chars[i]}」是多音字且字典沒有收這個詞`;
      }
    }
  }
  return null;
}
