// 核心轉換邏輯：純函式，不碰 DOM，不寫死任何鍵位。
// 鍵位一律由呼叫端傳入的 scheme（schemes/*.json）提供。

/**
 * 把一個不帶聲調的拼音音節轉成雙拼的兩個按鍵。
 * ü 可寫成 "ü" 或 "v"（例如 "lü" / "lv"、"nüe" / "nve"）。
 *
 * @param {string} syllable 拼音音節，例如 "zhuang"
 * @param {{initials: Object, finals: Object, zeroInitial: Object}} scheme 鍵位表
 * @returns {string} 兩個按鍵，例如 "vl"
 * @throws {Error} 音節無法用此方案拆解時
 */
export function syllableToKeys(syllable, scheme) {
  if (typeof syllable !== 'string' || syllable.trim() === '') {
    throw new Error('syllable must be a non-empty string');
  }
  if (!scheme || !scheme.initials || !scheme.finals || !scheme.zeroInitial) {
    throw new Error('scheme must have initials, finals and zeroInitial');
  }

  const s = syllable.trim().toLowerCase().replace(/ü/g, 'v');

  // 零聲母音節（a、o、e 開頭）：整個音節直接查表
  if (Object.hasOwn(scheme.zeroInitial, s)) {
    return scheme.zeroInitial[s];
  }

  // 聲母：先比對較長的（zh/ch/sh），再比對單字母
  const initial = Object.keys(scheme.initials)
    .sort((a, b) => b.length - a.length)
    .find((ini) => s.startsWith(ini));

  if (!initial) {
    throw new Error(`Unknown syllable: "${syllable}"`);
  }

  const final = s.slice(initial.length);
  if (!Object.hasOwn(scheme.finals, final)) {
    throw new Error(`Unknown syllable: "${syllable}"`);
  }

  return scheme.initials[initial] + scheme.finals[final];
}
