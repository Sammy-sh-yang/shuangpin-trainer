// P5 速度統計：純函式，不碰 DOM、不碰 localStorage。
//
// 一句的紀錄（record）：
//   { t: 完成時間 (ms timestamp), chars: 字數, keys: 正確按鍵數, errors: 打錯次數, ms: 打字時間 }
// 打字時間從第一個按鍵算到最後一個按鍵，不含讀題時間。
//
// 算法：
//   字/分（cpm） = chars ÷ (ms / 60000)
//   鍵/分（kpm） = keys ÷ (ms / 60000)
//   正確率      = keys ÷ (keys + errors)

export const MAX_HISTORY = 1000;

/** 建立一句的紀錄。 */
export function makeRecord({ t, chars, keys, errors, ms }) {
  for (const [name, v] of Object.entries({ t, chars, keys, errors, ms })) {
    if (!Number.isFinite(v) || v < 0) throw new Error(`${name} must be a non-negative number`);
  }
  if (chars === 0 || keys === 0) throw new Error('chars and keys must be positive');
  return { t, chars, keys, errors, ms };
}

/** 一句的速度。ms 為 0（只有一個按鍵）時速度為 null。 */
export function recordSpeed(rec) {
  const minutes = rec.ms / 60000;
  return {
    cpm: minutes > 0 ? rec.chars / minutes : null,
    kpm: minutes > 0 ? rec.keys / minutes : null,
    accuracy: rec.keys / (rec.keys + rec.errors),
  };
}

/**
 * 多句合計的速度：總字數 ÷ 總時間（不是每句速度的平均，避免短句權重過大）。
 * 沒有紀錄或總時間為 0 時速度為 null。
 */
export function summarizeRecords(records) {
  const sum = (k) => records.reduce((a, r) => a + r[k], 0);
  const chars = sum('chars');
  const keys = sum('keys');
  const errors = sum('errors');
  const ms = sum('ms');
  const minutes = ms / 60000;
  return {
    count: records.length,
    chars,
    cpm: minutes > 0 ? chars / minutes : null,
    kpm: minutes > 0 ? keys / minutes : null,
    accuracy: keys + errors > 0 ? keys / (keys + errors) : null,
  };
}

/** 加一筆紀錄，回傳新陣列（不修改傳入的陣列）；超過 max 筆時丟掉最舊的。 */
export function addRecord(history, rec, max = MAX_HISTORY) {
  const next = [...(history ?? []), rec];
  return next.length > max ? next.slice(next.length - max) : next;
}

/** 單句最快的字/分；沒有紀錄時為 null。 */
export function bestCpm(history) {
  const speeds = (history ?? []).map((r) => recordSpeed(r).cpm).filter((v) => v !== null);
  return speeds.length ? Math.max(...speeds) : null;
}

/** 把 timestamp 轉成當地日期字串 YYYY-MM-DD。 */
export function localDate(t) {
  const d = new Date(t);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * 每日摘要：依當地日期分組，新的日期在前，最多 days 天（有練習的天數）。
 * @returns {{date: string, count: number, chars: number, cpm: number|null, kpm: number|null, accuracy: number|null}[]}
 */
export function dailySummary(history, days = 14, toDate = localDate) {
  const groups = new Map();
  for (const r of history ?? []) {
    const date = toDate(r.t);
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date).push(r);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, days)
    .map(([date, recs]) => ({ date, ...summarizeRecords(recs) }));
}
