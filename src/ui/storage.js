// localStorage 存取。storage 由呼叫端傳入（瀏覽器用 window.localStorage，測試用假的）。

export const STORAGE_KEY = 'shuangpin-trainer:v1';

export function defaultState() {
  return {
    settings: { level: 'L1', showHints: true },
    stats: {}, // stats[schemeId][level] = { attempts, correct, totalMs, items }
    history: {}, // history[schemeId] = L4 每句紀錄陣列（見 src/speed.js）
  };
}

/** 讀取狀態；沒有資料或資料壞掉時回傳預設值。 */
export function loadState(storage) {
  const fallback = defaultState();
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      settings: { ...fallback.settings, ...(parsed.settings ?? {}) },
      stats: parsed.stats && typeof parsed.stats === 'object' ? parsed.stats : {},
      history: parsed.history && typeof parsed.history === 'object' ? parsed.history : {},
    };
  } catch {
    return fallback;
  }
}

/** 寫入狀態；storage 不能用（例如隱私模式額度滿了）時靜默失敗。 */
export function saveState(storage, state) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
