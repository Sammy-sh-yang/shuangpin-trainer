import { describe, it, expect } from 'vitest';
import { WORDS } from '../src/words.js';
import { SYLLABLES } from '../src/syllables.js';
import { loadDict, toV, checkWord } from './dict.js';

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
