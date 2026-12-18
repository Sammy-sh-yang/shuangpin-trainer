# 小鶴雙拼鍵位來源

## 來源
- 檔案：`docs/double_pinyin_flypy.schema.yaml`（原檔照抄，未修改）
- 出處：Rime 官方 GitHub repo `rime/rime-double-pinyin`
  https://github.com/rime/rime-double-pinyin/blob/master/double_pinyin_flypy.schema.yaml
- 方案版本：`version: "0.18"`（作者欄：double pinyin layout by 鶴 / Rime schema by 佛振）
- 下載日期：2026-12-18
- SHA-256：`6b522a7e9cb743474287a14678597460bd124369f32573dd63e8f04e7c41d4b9`

## 為什麼不是 flypy.com
2026-12-18 小鶴官網 flypy.com 開啟後停在「内容正在审核中」驗證頁，拿不到鍵位圖。
使用者同日決定改用上面的 Rime 方案檔當來源。注意：這是 Rime 維護的檔案，不是小鶴官方發布的。

## schemes/xiaohe.json 怎麼從 yaml 對應過來
看 yaml 的 `speller/algebra` 區段（第 56–84 行）：

| yaml 規則 | JSON 位置 |
|---|---|
| `xform/^sh/U/`、`^ch/I/`、`^zh/V/` | `initials` |
| `xform/iu$/Q/` … `xform/in$/B/` | `finals` |
| `xform/^([aoe])(ng)?$/$1$1$2/` 再套用韻母規則 | `zeroInitial` |

- 單字母韻母 a、o、e、i、u、v 沒有 xform 規則，按原字母。
- `[uv]e$ → T`：ue、ve 都是 t。`i?ong$ → S`：ong、iong 都是 s。`ing$|uai$ → K`、`[iu]ang$ → L`、`[iu]a$ → X` 同理。
- yaml 另有兩條 `derive`（備用打法，不是主要鍵位），JSON 沒收：
  - `^([jqxy])u$ → $1v`（ju 也可打 jv）
  - `^([aoe])([ioun])$ → $1$1$2`（ai 也可打 ad 等）
