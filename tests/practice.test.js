import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import xiaohe from '../schemes/xiaohe.json';
import { SYLLABLES } from '../src/syllables.js';
import { WORDS } from '../src/words.js';
import { SENTENCES } from '../src/sentences.js';
import { syllableToKeys } from '../src/shuangpin.js';
import {
  displayPinyin, buildL1Items, buildL2Items, buildL3Items, buildL4Items, formatKeys, checkAnswer, itemWeight,
  pickNext, emptyStats, recordResult, summarize, keyboardLabels,
} from '../src/practice.js';

describe('displayPinyin', () => {
  it('v 轉成 ü', () => {
    expect(displayPinyin('v')).toBe('ü');
    expect(displayPinyin('ve')).toBe('üe');
    expect(displayPinyin('nve')).toBe('nüe');
  });
  it('沒有 v 的不變', () => expect(displayPinyin('zhuang')).toBe('zhuang'));
});

describe('buildL1Items', () => {
  const items = buildL1Items(xiaohe);
  it('每個韻母一題', () => {
    expect(items).toHaveLength(Object.keys(xiaohe.finals).length);
  });
  it('答案取自 scheme.finals', () => {
    for (const it of items) expect(it.answer).toBe(xiaohe.finals[it.id]);
  });
  it('ü 系韻母顯示成 ü', () => {
    expect(items.find((i) => i.id === 've').prompt).toBe('üe');
    expect(items.find((i) => i.id === 'v').prompt).toBe('ü');
  });
  it('沒有 finals 丟錯', () => expect(() => buildL1Items({})).toThrow());
});

describe('buildL2Items', () => {
  it('答案等於 syllableToKeys', () => {
    const items = buildL2Items(xiaohe, ['zhuang', 'a', 'lü']);
    expect(items).toEqual([
      { id: 'zhuang', prompt: 'zhuang', answer: 'vl' },
      { id: 'a', prompt: 'a', answer: 'aa' },
      { id: 'lv', prompt: 'lü', answer: 'lv' },
    ]);
  });
  it('非陣列丟錯', () => expect(() => buildL2Items(xiaohe, 'ma')).toThrow());
  it('無法拆解的音節丟錯', () => expect(() => buildL2Items(xiaohe, ['xyz'])).toThrow());
});

describe('buildL3Items', () => {
  it('答案是每個音節 syllableToKeys 接起來', () => {
    const items = buildL3Items(xiaohe, [['銀行', 'yin hang'], ['女兒', 'nü er'], ['策略', 'ce lüe']]);
    expect(items).toEqual([
      { id: '銀行', prompt: '銀行', pinyin: 'yin hang', answer: 'ybhh' },
      { id: '女兒', prompt: '女兒', pinyin: 'nü er', answer: 'nver' },
      { id: '策略', prompt: '策略', pinyin: 'ce lüe', answer: 'celt' },
    ]);
  });
  it('拼音可用 v 寫 ü，顯示時轉回 ü', () => {
    expect(buildL3Items(xiaohe, [['旅行', 'lv xing']])[0]).toMatchObject({ pinyin: 'lü xing', answer: 'lvxk' });
  });
  it('零聲母音節也用 zeroInitial', () => {
    expect(buildL3Items(xiaohe, [['而且', 'er qie']])[0].answer).toBe(xiaohe.zeroInitial.er + 'qp');
  });
  it('字數跟音節數不符丟錯', () => expect(() => buildL3Items(xiaohe, [['銀行', 'yin']])).toThrow());
  it('非陣列丟錯', () => expect(() => buildL3Items(xiaohe, '銀行')).toThrow());
  it('無法拆解的音節丟錯', () => expect(() => buildL3Items(xiaohe, [['測試', 'xyz shi']])).toThrow());
  it('整個 WORDS 都能建題，答案長度 = 字數 × 2', () => {
    for (const item of buildL3Items(xiaohe, WORDS)) {
      expect(item.answer, item.id).toMatch(/^[a-z]+$/);
      expect(item.answer.length, item.id).toBe([...item.id].length * 2);
    }
  });
});

describe('buildL4Items', () => {
  it('去掉分詞空格，每個字有拼音與兩鍵，answer 是整句按鍵', () => {
    const [item] = buildL4Items(xiaohe, [['去 銀行', 'qu yin hang']]);
    const qu = syllableToKeys('qu', xiaohe);
    expect(item).toEqual({
      id: '去銀行',
      prompt: '去銀行',
      chars: [
        { char: '去', pinyin: 'qu', keys: qu },
        { char: '銀', pinyin: 'yin', keys: 'yb' },
        { char: '行', pinyin: 'hang', keys: 'hh' },
      ],
      answer: `${qu}ybhh`,
    });
  });
  it('ü 用 v 或 ü 都可以，顯示成 ü', () => {
    const [item] = buildL4Items(xiaohe, [['去 旅行', 'qu lv xing']]);
    expect(item.chars[1]).toEqual({ char: '旅', pinyin: 'lü', keys: 'lv' });
    expect(buildL4Items(xiaohe, [['去 旅行', 'qu lü xing']])[0]).toEqual(item);
  });
  it('零聲母音節也用 zeroInitial', () => {
    expect(buildL4Items(xiaohe, [['而且', 'er qie']])[0].answer).toBe(xiaohe.zeroInitial.er + 'qp');
  });
  it('字數跟音節數不符丟錯', () => expect(() => buildL4Items(xiaohe, [['去 銀行', 'qu yin']])).toThrow());
  it('非陣列丟錯', () => expect(() => buildL4Items(xiaohe, '去銀行')).toThrow());
  it('無法拆解的音節丟錯', () => expect(() => buildL4Items(xiaohe, [['測試', 'xyz shi']])).toThrow());
  it('整個 SENTENCES 都能建題，答案長度 = 字數 × 2', () => {
    for (const item of buildL4Items(xiaohe, SENTENCES)) {
      expect(item.answer, item.id).toMatch(/^[a-z]+$/);
      expect(item.answer.length, item.id).toBe(item.chars.length * 2);
      expect(item.prompt, item.id).not.toMatch(/\s/);
    }
  });
});

describe('formatKeys', () => {
  it('每兩鍵一組、大寫', () => expect(formatKeys('ybhh', 4)).toBe('YB HH'));
  it('未輸入的位置用 _', () => {
    expect(formatKeys('', 4)).toBe('__ __');
    expect(formatKeys('ybh', 4)).toBe('YB H_');
  });
});

describe('SYLLABLES 音節表', () => {
  it('沒有重複', () => expect(new Set(SYLLABLES).size).toBe(SYLLABLES.length));
  it('每個音節都能轉成兩鍵', () => {
    for (const syl of SYLLABLES) {
      expect(syllableToKeys(syl, xiaohe), syl).toMatch(/^[a-z]{2}$/);
    }
  });
  it('每個音節都出現在 docs/luna_pinyin.dict.yaml 的單字讀音裡', () => {
    const dictPath = fileURLToPath(new URL('../docs/luna_pinyin.dict.yaml', import.meta.url));
    const dict = readFileSync(dictPath, 'utf8');
    const valid = new Set();
    for (const line of dict.split('\n')) {
      const [text, code] = line.split('\t');
      if (code && [...text].length === 1 && /^[a-z]+$/.test(code.trim())) valid.add(code.trim());
    }
    expect(valid.size).toBeGreaterThan(400);
    for (const syl of SYLLABLES) {
      expect(valid.has(syl.replace(/ü/g, 'v')), syl).toBe(true);
    }
  });
  it('包含所有零聲母音節', () => {
    for (const syl of Object.keys(xiaohe.zeroInitial)) expect(SYLLABLES).toContain(syl);
  });
});

describe('checkAnswer', () => {
  const item = { id: 'x', prompt: 'x', answer: 'vl' };
  it('正確', () => expect(checkAnswer(item, 'vl')).toBe(true));
  it('不分大小寫', () => expect(checkAnswer(item, 'VL')).toBe(true));
  it('錯誤', () => expect(checkAnswer(item, 'vk')).toBe(false));
  it('非字串為錯', () => expect(checkAnswer(item, null)).toBe(false));
});

describe('itemWeight', () => {
  it('沒練過的權重 3', () => expect(itemWeight(undefined)).toBe(3));
  it('常錯的權重比常對的高', () => {
    expect(itemWeight({ attempts: 10, wrong: 8 })).toBeGreaterThan(itemWeight({ attempts: 10, wrong: 0 }));
  });
  it('權重介於 1 和 5 之間', () => {
    expect(itemWeight({ attempts: 100, wrong: 0 })).toBeGreaterThanOrEqual(1);
    expect(itemWeight({ attempts: 100, wrong: 100 })).toBeLessThanOrEqual(5);
  });
});

describe('pickNext', () => {
  const items = [{ id: 'a' }, { id: 'b' }];
  it('依權重抽題：rng 小抽第一題、大抽第二題', () => {
    expect(pickNext(items, {}, () => 0).id).toBe('a');
    expect(pickNext(items, {}, () => 0.99).id).toBe('b');
  });
  it('錯題被抽中的機率較高', () => {
    const stats = { a: { attempts: 10, wrong: 0 }, b: { attempts: 10, wrong: 10 } };
    // a 權重 ≈1.18、b ≈4.82；rng=0.3 落在 b 的區間
    expect(pickNext(items, stats, () => 0.3).id).toBe('b');
    let countB = 0;
    let seed = 1;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1000; i++) if (pickNext(items, stats, rng).id === 'b') countB++;
    expect(countB).toBeGreaterThan(700);
  });
  it('不會連續抽到同一題', () => {
    for (const r of [0, 0.5, 0.99]) expect(pickNext(items, {}, () => r, 'a').id).toBe('b');
  });
  it('只有一題時可以重複', () => {
    expect(pickNext([{ id: 'a' }], {}, () => 0.5, 'a').id).toBe('a');
  });
  it('空題庫丟錯', () => expect(() => pickNext([])).toThrow());
});

describe('recordResult / summarize', () => {
  it('emptyStats 摘要為空', () => {
    expect(summarize(emptyStats())).toEqual({ attempts: 0, accuracy: null, avgMs: null });
  });
  it('累計正確率與平均反應時間', () => {
    let s = emptyStats();
    s = recordResult(s, 'ma', true, 1000);
    s = recordResult(s, 'ma', false, 3000);
    s = recordResult(s, 'ba', true, 2000);
    expect(summarize(s)).toEqual({ attempts: 3, accuracy: 2 / 3, avgMs: 2000 });
    expect(s.items.ma).toEqual({ attempts: 2, wrong: 1, totalMs: 4000 });
    expect(s.items.ba).toEqual({ attempts: 1, wrong: 0, totalMs: 2000 });
  });
  it('不修改傳入的物件', () => {
    const s = emptyStats();
    recordResult(s, 'ma', true, 100);
    expect(s).toEqual(emptyStats());
  });
  it('傳入 undefined 視為空統計', () => {
    expect(recordResult(undefined, 'ma', true, 5).attempts).toBe(1);
  });
  it('反應時間不合法丟錯', () => {
    expect(() => recordResult(emptyStats(), 'ma', true, -1)).toThrow();
    expect(() => recordResult(emptyStats(), 'ma', true, NaN)).toThrow();
  });
});

describe('keyboardLabels', () => {
  const labels = keyboardLabels(xiaohe);
  it('翹舌聲母標在對應鍵', () => {
    expect(labels.v.initials).toEqual(['zh']);
    expect(labels.i.initials).toEqual(['ch']);
    expect(labels.u.initials).toEqual(['sh']);
  });
  it('韻母標在對應鍵，ü 顯示成 ü', () => {
    expect(labels.l.finals).toEqual(['iang', 'uang']);
    expect(labels.t.finals).toEqual(['ue', 'üe']);
    expect(labels.v.finals).toEqual(['ui']);
  });
  it('跟按鍵字母相同的不標', () => {
    expect(labels.a).toBeUndefined();
    expect(labels.b.initials).toEqual([]);
  });
  it('標籤來自 scheme，不是寫死的', () => {
    const fake = { initials: { zh: 'q' }, finals: { ang: 'q' } };
    expect(keyboardLabels(fake)).toEqual({ q: { initials: ['zh'], finals: ['ang'] } });
  });
});
