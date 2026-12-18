import { describe, it, expect } from 'vitest';
import { SENTENCES } from '../src/sentences.js';
import { SYLLABLES } from '../src/syllables.js';
import { loadDict, toV, checkWord } from './dict.js';

// 把一句拆成 [詞, 該詞的拼音]；字數跟音節數不合時回傳 null。
function segments(text, pinyin) {
  const syls = pinyin.split(' ');
  const out = [];
  let i = 0;
  for (const seg of text.split(' ')) {
    const n = [...seg].length;
    out.push([seg, syls.slice(i, i + n).join(' ')]);
    i += n;
  }
  return i === syls.length ? out : null;
}

describe('SENTENCES 短句表', () => {
  it('至少 100 句', () => expect(SENTENCES.length).toBeGreaterThanOrEqual(100));
  it('沒有重複的句子', () => {
    const texts = SENTENCES.map(([t]) => t.replace(/ /g, ''));
    expect(new Set(texts).size).toBe(texts.length);
  });
  it('每句 6 到 16 個字', () => {
    for (const [text] of SENTENCES) {
      const n = [...text.replace(/ /g, '')].length;
      expect(n >= 6 && n <= 16, `${text}：${n} 字`).toBe(true);
    }
  });
  it('只用單一空格分詞，沒有標點', () => {
    for (const [text, pinyin] of SENTENCES) {
      expect(text, text).toMatch(/^[\u4e00-\u9fff]+( [\u4e00-\u9fff]+)*$/);
      expect(pinyin, text).toMatch(/^[a-zü]+( [a-zü]+)*$/);
    }
  });
  it('字數等於音節數', () => {
    for (const [text, pinyin] of SENTENCES) expect(segments(text, pinyin), text).not.toBeNull();
  });
  it('每個音節都在 SYLLABLES 音節表裡', () => {
    const valid = new Set(SYLLABLES.map(toV));
    for (const [text, pinyin] of SENTENCES) {
      for (const syl of toV(pinyin).split(' ')) expect(valid.has(syl), `${text} ${syl}`).toBe(true);
    }
  });
  it('每個詞的拼音都通過 docs/luna_pinyin.dict.yaml 驗證', () => {
    const dict = loadDict();
    const failures = [];
    for (const [text, pinyin] of SENTENCES) {
      for (const [seg, p] of segments(text, pinyin) ?? []) {
        const reason = checkWord(dict, seg, p);
        if (reason !== null) failures.push(`${text}｜${seg} ${p}：${reason}`);
      }
    }
    expect(failures).toEqual([]);
  });
});

describe('segments', () => {
  it('依空格把拼音分給每個詞', () => {
    expect(segments('我們 去 公園', 'wo men qu gong yuan')).toEqual([
      ['我們', 'wo men'], ['去', 'qu'], ['公園', 'gong yuan'],
    ]);
  });
  it('音節數不合回傳 null', () => expect(segments('我們 去', 'wo men')).toBeNull());
});
