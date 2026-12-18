import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WORDS } from '../src/words.js';
import { SYLLABLES } from '../src/syllables.js';

// 讀 docs/luna_pinyin.dict.yaml：分成「多字詞」與「單字」兩張表，值是 [{ code, weight }]。
function loadDict() {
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

const toV = (p) => p.replace(/ü/g, 'v');

/**
 * 驗證一個詞組的拼音（規則見 docs/words-source.md）：
 * 1. 字典有這個詞：拼音必須等於字典列的其中一個讀音。
 * 2. 字典沒有這個詞：每個字的讀音都要在字典裡；
 *    若該字有多個讀音，這個讀音必須是權重最高的、且權重 ≥ 90%，否則視為無法判定（失敗）。
 * 回傳 null 表示通過，否則回傳原因。
 */
function checkWord(dict, text, pinyin) {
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

describe('WORDS 詞組表', () => {
  it('至少 500 個', () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(500);
  });
  it('沒有重複的詞', () => {
    const texts = WORDS.map(([t]) => t);
    expect(new Set(texts).size).toBe(texts.length);
  });
  it('字數等於音節數', () => {
    for (const [text, pinyin] of WORDS) {
      expect(pinyin.split(' ').length, text).toBe([...text].length);
    }
  });
  it('每個音節都在 SYLLABLES 音節表裡', () => {
    const valid = new Set(SYLLABLES.map(toV));
    for (const [text, pinyin] of WORDS) {
      for (const syl of toV(pinyin).split(' ')) expect(valid.has(syl), `${text} ${syl}`).toBe(true);
    }
  });
  it('每個詞的拼音都通過 docs/luna_pinyin.dict.yaml 驗證', () => {
    const dict = loadDict();
    const failures = WORDS
      .map(([text, pinyin]) => [text, pinyin, checkWord(dict, text, pinyin)])
      .filter(([, , reason]) => reason !== null)
      .map(([text, pinyin, reason]) => `${text} ${pinyin}：${reason}`);
    expect(failures).toEqual([]);
  });
});

describe('checkWord 驗證規則本身', () => {
  const dict = loadDict();
  it('字典有收的詞：讀音一致通過', () => expect(checkWord(dict, '銀行', 'yin hang')).toBeNull());
  it('字典有收的詞：讀音不一致失敗', () => expect(checkWord(dict, '銀行', 'yin xing')).not.toBeNull());
  it('字典有多個讀音的詞：任一個都通過', () => {
    expect(checkWord(dict, '什麼', 'shen me')).toBeNull();
    expect(checkWord(dict, '什麼', 'she me')).toBeNull();
  });
  it('字典沒收的詞、單音字：通過', () => expect(checkWord(dict, '我們', 'wo men')).toBeNull());
  it('字典沒收的詞、多音字但用主要讀音（≥90%）：通過', () => {
    expect(checkWord(dict, '真的', 'zhen de')).toBeNull();
  });
  it('字典沒收的詞、多音字用次要讀音：失敗', () => expect(checkWord(dict, '真的', 'zhen di')).not.toBeNull());
  it('字典沒收的詞、多音字主要讀音 < 90%：失敗', () => expect(checkWord(dict, '睡覺', 'shui jiao')).not.toBeNull());
  it('讀音不存在：失敗', () => expect(checkWord(dict, '我們', 'wo man')).not.toBeNull());
});
