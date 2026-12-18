import { describe, it, expect } from 'vitest';
import { STORAGE_KEY, defaultState, loadState, saveState } from '../src/ui/storage.js';

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
}

describe('loadState', () => {
  it('沒有資料回傳預設值', () => expect(loadState(fakeStorage())).toEqual(defaultState()));
  it('沒有 storage 回傳預設值', () => expect(loadState(null)).toEqual(defaultState()));
  it('JSON 壞掉回傳預設值', () => {
    expect(loadState(fakeStorage({ [STORAGE_KEY]: '{oops' }))).toEqual(defaultState());
  });
  it('缺少的設定用預設值補上', () => {
    const s = loadState(fakeStorage({ [STORAGE_KEY]: JSON.stringify({ settings: { level: 'L2' } }) }));
    expect(s.settings).toEqual({ level: 'L2', showHints: true });
    expect(s.stats).toEqual({});
    expect(s.history).toEqual({});
  });
  it('history 不是物件時用預設值', () => {
    const s = loadState(fakeStorage({ [STORAGE_KEY]: JSON.stringify({ history: 'x' }) }));
    expect(s.history).toEqual({});
  });
  it('getItem 丟錯時回傳預設值', () => {
    expect(loadState({ getItem: () => { throw new Error('x'); } })).toEqual(defaultState());
  });
});

describe('saveState', () => {
  it('存進去再讀出來一樣', () => {
    const st = fakeStorage();
    const state = {
      settings: { level: 'L2', showHints: false },
      stats: { xiaohe: { L1: { attempts: 1 } } },
      history: { xiaohe: [{ t: 1, chars: 6, keys: 12, errors: 1, ms: 9000 }] },
    };
    expect(saveState(st, state)).toBe(true);
    expect(loadState(st)).toEqual(state);
  });
  it('setItem 丟錯時回傳 false', () => {
    expect(saveState({ setItem: () => { throw new Error('full'); } }, defaultState())).toBe(false);
  });
});
