import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { syllableToKeys } from '../src/shuangpin.js';
import xiaohe from '../schemes/xiaohe.json';

// 預期答案依 docs/double_pinyin_flypy.schema.yaml 的 speller/algebra 規則手算

describe('syllableToKeys - 零聲母音節（每個獨立一個 case）', () => {
  it('a → aa', () => expect(syllableToKeys('a', xiaohe)).toBe('aa'));
  it('ai → ai', () => expect(syllableToKeys('ai', xiaohe)).toBe('ai'));
  it('an → an', () => expect(syllableToKeys('an', xiaohe)).toBe('an'));
  it('ang → ah', () => expect(syllableToKeys('ang', xiaohe)).toBe('ah'));
  it('ao → ao', () => expect(syllableToKeys('ao', xiaohe)).toBe('ao'));
  it('e → ee', () => expect(syllableToKeys('e', xiaohe)).toBe('ee'));
  it('ei → ei', () => expect(syllableToKeys('ei', xiaohe)).toBe('ei'));
  it('en → en', () => expect(syllableToKeys('en', xiaohe)).toBe('en'));
  it('eng → eg', () => expect(syllableToKeys('eng', xiaohe)).toBe('eg'));
  it('er → er', () => expect(syllableToKeys('er', xiaohe)).toBe('er'));
  it('o → oo', () => expect(syllableToKeys('o', xiaohe)).toBe('oo'));
  it('ou → ou', () => expect(syllableToKeys('ou', xiaohe)).toBe('ou'));
});

describe('syllableToKeys - 翹舌聲母', () => {
  it('zh → v', () => expect(syllableToKeys('zhang', xiaohe)).toBe('vh'));
  it('ch → i', () => expect(syllableToKeys('chuan', xiaohe)).toBe('ir'));
  it('sh → u', () => expect(syllableToKeys('shui', xiaohe)).toBe('uv'));
  it('zhi / chi / shi', () => {
    expect(syllableToKeys('zhi', xiaohe)).toBe('vi');
    expect(syllableToKeys('chi', xiaohe)).toBe('ii');
    expect(syllableToKeys('shi', xiaohe)).toBe('ui');
  });
});

describe('syllableToKeys - 韻母', () => {
  const cases = [
    ['liu', 'lq'], ['mei', 'mw'], ['duan', 'dr'], ['lue', 'lt'], ['jue', 'jt'],
    ['lun', 'ly'], ['guo', 'go'], ['bie', 'bp'], ['tong', 'ts'], ['xiong', 'xs'],
    ['ming', 'mk'], ['kuai', 'kk'], ['tai', 'td'], ['fen', 'ff'], ['feng', 'fg'],
    ['liang', 'll'], ['huang', 'hl'], ['bang', 'bh'], ['tian', 'tm'], ['man', 'mj'],
    ['dou', 'dz'], ['jia', 'jx'], ['gua', 'gx'], ['xiao', 'xn'], ['hao', 'hc'],
    ['gui', 'gv'], ['lin', 'lb'], ['bo', 'bo'], ['ma', 'ma'], ['de', 'de'],
    ['ni', 'ni'], ['wu', 'wu'], ['yu', 'yu'], ['ju', 'ju'], ['zhuang', 'vl'],
  ];
  it.each(cases)('%s → %s', (syl, keys) => {
    expect(syllableToKeys(syl, xiaohe)).toBe(keys);
  });
});

describe('syllableToKeys - ü 的寫法', () => {
  it('lv 與 lü 都是 lv', () => {
    expect(syllableToKeys('lv', xiaohe)).toBe('lv');
    expect(syllableToKeys('lü', xiaohe)).toBe('lv');
  });
  it('nve 與 nüe 都是 nt', () => {
    expect(syllableToKeys('nve', xiaohe)).toBe('nt');
    expect(syllableToKeys('nüe', xiaohe)).toBe('nt');
  });
});

describe('syllableToKeys - 輸入處理與錯誤', () => {
  it('忽略大小寫與前後空白', () => {
    expect(syllableToKeys('  ZHANG ', xiaohe)).toBe('vh');
  });
  it('空字串丟錯', () => {
    expect(() => syllableToKeys('', xiaohe)).toThrow();
  });
  it('非字串丟錯', () => {
    expect(() => syllableToKeys(null, xiaohe)).toThrow();
  });
  it('無法拆解的音節丟錯', () => {
    expect(() => syllableToKeys('xyz', xiaohe)).toThrow(/Unknown syllable/);
    expect(() => syllableToKeys('ii', xiaohe)).toThrow(/Unknown syllable/);
  });
  it('沒有傳 scheme 丟錯', () => {
    expect(() => syllableToKeys('ma')).toThrow();
  });
  it('鍵位來自 scheme，不是寫死的', () => {
    const fake = {
      initials: { m: '1' },
      finals: { a: '2' },
      zeroInitial: { a: '33' },
    };
    expect(syllableToKeys('ma', fake)).toBe('12');
    expect(syllableToKeys('a', fake)).toBe('33');
  });
});

// 交叉驗證：直接讀 docs/ 的 Rime yaml，套用它的 xform 規則，
// 跟 schemes/xiaohe.json 算出來的結果比對，確認 JSON 沒抄錯。
describe('schemes/xiaohe.json 與 docs/ 來源一致', () => {
  const yamlPath = fileURLToPath(new URL('../docs/double_pinyin_flypy.schema.yaml', import.meta.url));
  const yaml = readFileSync(yamlPath, 'utf8');
  const rules = [];
  let xlit = null;
  for (const line of yaml.split('\n')) {
    const x = line.match(/^\s*- xform\/(.*)\/(.*)\/\s*$/);
    if (x && rules.length < 1000) rules.push([new RegExp(x[1]), x[2]]);
    const l = line.match(/^\s*- xlit\/(\w+)\/(\w+)\/\s*$/);
    if (l) { xlit = l; break; } // 之後的規則是反向（鍵→拼音），不用
  }
  const applyRime = (syl) => {
    let s = syl;
    for (const [re, rep] of rules) s = s.replace(re, rep);
    for (let i = 0; i < xlit[1].length; i++) s = s.split(xlit[1][i]).join(xlit[2][i]);
    return s;
  };

  it('有讀到 yaml 規則', () => {
    expect(rules.length).toBeGreaterThan(20);
    expect(xlit).not.toBeNull();
  });

  it('所有零聲母音節一致', () => {
    for (const syl of Object.keys(xiaohe.zeroInitial)) {
      expect(syllableToKeys(syl, xiaohe), syl).toBe(applyRime(syl));
    }
  });

  it('所有「聲母 + 韻母」組合一致', () => {
    for (const ini of Object.keys(xiaohe.initials)) {
      for (const fin of Object.keys(xiaohe.finals)) {
        const syl = ini + fin;
        if (Object.hasOwn(xiaohe.zeroInitial, syl)) continue;
        expect(syllableToKeys(syl, xiaohe), syl).toBe(applyRime(syl));
      }
    }
  });
});
