# 雙拼練習器 (Shuangpin Trainer)

練習**小鶴雙拼**的網頁小工具。Vite（vanilla JS）+ Vitest，純前端，資料之後會存在瀏覽器的 localStorage，沒有後端。

> 目前進度：**P5 完成**（L1 韻母、L2 音節、L3 詞組、L4 短句連打四種練習，L4 有速度統計）。

## 快速開始

```bash
npm install
npx vitest run   # 執行所有測試
npm run dev      # 本機開發伺服器
npm run build    # 建置到 dist/
```

開發時用 Node 22 測過；其他版本沒測過。

## 檔案結構

```
schemes/xiaohe.json   小鶴雙拼鍵位表（一個方案一個檔）
src/shuangpin.js      核心轉換邏輯（純函式，不碰 DOM）
tests/                Vitest 測試
docs/                 鍵位來源與參考資料
index.html            入口頁（目前是空殼）
vite.config.js        base = '/shuangpin-trainer/'
```

規劃中但還沒建立：`src/ui/`（畫面相關程式，P2 開始）。

## 核心函式

```js
import { syllableToKeys } from './src/shuangpin.js';
import xiaohe from './schemes/xiaohe.json';

syllableToKeys('zhuang', xiaohe); // 'vl'
syllableToKeys('ang', xiaohe);    // 'ah'（零聲母）
syllableToKeys('lü', xiaohe);     // ü 可寫成 ü 或 v
```

- 輸入不帶聲調的拼音音節，回傳兩個按鍵。
- 無法拆解的音節會丟出 `Error`。
- 程式不寫死任何鍵位，一律從傳入的 scheme（`schemes/*.json`）讀取。

## 鍵位表格式

`schemes/*.json` 分三塊：

| 欄位 | 內容 |
|---|---|
| `initials` | 聲母 → 按鍵（例如 `zh → v`） |
| `finals` | 韻母 → 按鍵（例如 `iang → l`） |
| `zeroInitial` | 零聲母音節（a、o、e 開頭）→ 兩鍵，單獨列出，不混在 `finals` 裡 |

## 鍵位來源

小鶴官網 flypy.com 在 2026-12-18 打不開（停在驗證頁），所以鍵位改依 Rime 的 [`rime/rime-double-pinyin`](https://github.com/rime/rime-double-pinyin) 裡的 `double_pinyin_flypy.schema.yaml` 建立。原檔照抄存在 `docs/`，對應方式寫在 [`docs/xiaohe-source.md`](docs/xiaohe-source.md)。

注意：這是 Rime 維護的方案檔，不是小鶴官方發布的。yaml 裡的備用打法（`derive` 規則，例如 ju 也可打 jv）沒有收進 JSON。

**鍵位規則：** 鍵位只能依 `docs/` 裡的參考資料建立，不可憑記憶產生。

## 開發階段

- [x] **P1**：專案骨架 + 鍵位對照表 + `syllableToKeys()` + 測試
- [x] **P2**：練習畫面 L1（韻母→按鍵）、L2（音節→兩鍵）、虛擬鍵盤、錯題加權、正確率與反應時間
- [x] **P3**：GitHub Pages 自動部署（GitHub Actions）
- [x] **P4**：L3 詞組出題（用詞組避開多音字）；詞組來源見 [`docs/words-source.md`](docs/words-source.md)
- [x] **P5**：L4 短句連打、速度統計；短句來源與速度算法見 [`docs/sentences-source.md`](docs/sentences-source.md)

## 測試規則

- 核心邏輯的每個函式都要有測試。
- 每個零聲母音節都有獨立的測試案例。
- 測試失敗時不改預期答案來讓測試通過，先查清楚哪裡不一致。
