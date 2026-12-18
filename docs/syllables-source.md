# L2 音節表來源

## 來源
- 檔案：`docs/luna_pinyin.dict.yaml`（原檔照抄，未修改）
- 出處：Rime 官方 GitHub repo `rime/rime-luna-pinyin`
  https://github.com/rime/rime-luna-pinyin/blob/master/luna_pinyin.dict.yaml
- 字典版本：`version: "2024.02.10"`
- 下載日期：2026-12-18
- SHA-256：`c58691039241a9e361c829b44bca28275e46bb27b75c0fdeaad68defc4e10396`

## 怎麼用
`src/syllables.js` 是手寫的普通話音節表（不含鍵位）。`tests/practice.test.js` 會讀這份字典，
取出所有「單字」詞條的讀音當作合法音節，驗證 `SYLLABLES` 的每個音節都在裡面。

2026-12-18 比對結果：字典的單字讀音共 424 個音節，`SYLLABLES` 有 408 個，全部在字典裡。
字典有、音節表刻意不收的 16 個（罕用字或嘆詞，使用者同日同意不收）：
biang cei din eh fiao fong lo lvan nia nun pia rua sei tei wong yai
