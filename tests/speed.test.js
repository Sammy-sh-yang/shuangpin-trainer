import { describe, it, expect } from 'vitest';
import {
  MAX_HISTORY, makeRecord, recordSpeed, summarizeRecords, addRecord, bestCpm, localDate, dailySummary,
} from '../src/speed.js';

const rec = (over = {}) => makeRecord({ t: 0, chars: 10, keys: 20, errors: 0, ms: 60000, ...over });

describe('makeRecord', () => {
  it('回傳紀錄物件', () => {
    expect(rec({ t: 5, errors: 2 })).toEqual({ t: 5, chars: 10, keys: 20, errors: 2, ms: 60000 });
  });
  it('負數或非數字丟錯', () => {
    expect(() => rec({ ms: -1 })).toThrow();
    expect(() => rec({ errors: NaN })).toThrow();
    expect(() => rec({ chars: undefined })).toThrow();
  });
  it('字數或按鍵數為 0 丟錯', () => {
    expect(() => rec({ chars: 0 })).toThrow();
    expect(() => rec({ keys: 0 })).toThrow();
  });
});

describe('recordSpeed', () => {
  it('10 字 20 鍵 1 分鐘 → 10 字/分、20 鍵/分', () => {
    expect(recordSpeed(rec())).toEqual({ cpm: 10, kpm: 20, accuracy: 1 });
  });
  it('30 秒打完速度加倍', () => {
    const s = recordSpeed(rec({ ms: 30000 }));
    expect(s.cpm).toBe(20);
    expect(s.kpm).toBe(40);
  });
  it('正確率 = 正確鍵 ÷ (正確鍵 + 打錯)', () => {
    expect(recordSpeed(rec({ errors: 5 })).accuracy).toBe(0.8);
  });
  it('時間為 0 時速度為 null', () => {
    expect(recordSpeed(rec({ ms: 0 }))).toEqual({ cpm: null, kpm: null, accuracy: 1 });
  });
});

describe('summarizeRecords', () => {
  it('沒有紀錄', () => {
    expect(summarizeRecords([])).toEqual({ count: 0, chars: 0, cpm: null, kpm: null, accuracy: null });
  });
  it('用總字數 ÷ 總時間，不是每句速度的平均', () => {
    // 10 字 1 分鐘 + 10 字 3 分鐘 → 20 字 / 4 分鐘 = 5 字/分（每句平均會是 6.67）
    const s = summarizeRecords([rec(), rec({ ms: 180000 })]);
    expect(s.count).toBe(2);
    expect(s.chars).toBe(20);
    expect(s.cpm).toBe(5);
    expect(s.kpm).toBe(10);
  });
  it('正確率用所有按鍵合計', () => {
    expect(summarizeRecords([rec({ errors: 10 }), rec()]).accuracy).toBe(0.8);
  });
});

describe('addRecord', () => {
  it('加到最後且不修改原陣列', () => {
    const h = [rec({ t: 1 })];
    const next = addRecord(h, rec({ t: 2 }));
    expect(next.map((r) => r.t)).toEqual([1, 2]);
    expect(h).toHaveLength(1);
  });
  it('history 為 undefined 時當作空陣列', () => expect(addRecord(undefined, rec())).toHaveLength(1));
  it('超過上限丟掉最舊的', () => {
    const h = [1, 2, 3].map((t) => rec({ t }));
    expect(addRecord(h, rec({ t: 4 }), 3).map((r) => r.t)).toEqual([2, 3, 4]);
  });
  it('預設上限 1000 筆', () => expect(MAX_HISTORY).toBe(1000));
});

describe('bestCpm', () => {
  it('取單句最快', () => expect(bestCpm([rec(), rec({ ms: 20000 }), rec({ ms: 0 })])).toBe(30));
  it('沒有紀錄為 null', () => {
    expect(bestCpm([])).toBeNull();
    expect(bestCpm(undefined)).toBeNull();
  });
});

describe('localDate', () => {
  it('格式 YYYY-MM-DD（當地時間）', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05');
  });
});

describe('dailySummary', () => {
  const day = (d) => new Date(2026, 11, d, 12).getTime();
  it('依日期分組，新的在前', () => {
    const h = [rec({ t: day(1) }), rec({ t: day(2) }), rec({ t: day(2), ms: 180000 })];
    const s = dailySummary(h);
    expect(s.map((d) => d.date)).toEqual(['2026-12-02', '2026-12-01']);
    expect(s[0]).toMatchObject({ count: 2, chars: 20, cpm: 5 });
    expect(s[1]).toMatchObject({ count: 1, cpm: 10 });
  });
  it('最多 days 天', () => {
    const h = [1, 2, 3, 4].map((d) => rec({ t: day(d) }));
    expect(dailySummary(h, 2).map((d) => d.date)).toEqual(['2026-12-04', '2026-12-03']);
  });
  it('可注入日期函式', () => {
    const s = dailySummary([rec({ t: 1 }), rec({ t: 2 })], 14, (t) => (t === 1 ? 'a' : 'b'));
    expect(s.map((d) => d.date)).toEqual(['b', 'a']);
  });
  it('沒有紀錄回傳空陣列', () => expect(dailySummary([])).toEqual([]));
});
