# 2026-12-14-browser-simulation

## Status

- Accepted

## Context

- 教學實驗需要在離線環境編輯拓撲、重現相同負載，並即時看出失敗原因。

## Decision

- 使用 TypeScript 純函式按拓撲順序計算每秒的流量與延遲分布。拒絕有向環路。播放倍率只改變步進頻率。
- React 管理編輯與播放狀態，SVG 畫出可縮放設備和路徑。將工作稿及手動存檔分開保存在 localStorage，匯入與讀檔共用驗證。
- 將 Vite 的靜態輸出另打包成可離線開啟的單檔，避免講師展示時依賴本機伺服器。

## Consequences

- 不需後端與金鑰。流量採連續量，能保留小比例分流，但只適合比較趨勢，無法推斷實機 SLA。工作稿僅在同一瀏覽器與來源下可用。

## Related

- Feature FEAT-001-architect-lab
- Task TASK-001-architect-lab

# 2026-12-14-course-grading

## Status

- Accepted

## Context

- 學員可以自由移動、自訂命名與暫停。評量需要對不同操作順序給出一致結果，練習也不應覆蓋原本的設計。

## Decision

- 課程各自保留架構草稿，進度依穩定的課程 ID 儲存。一般畫布狀態在練習期間保留於記憶體。
- 以題目指定的流量執行既有模擬引擎，並比對實際連線、元件種類與可量測的服務目標。涉及時間與故障的題目使用固定測試步驟。

## Consequences

- 同一份答案可離線重現評分。通關紀錄僅供個人學習，無防作弊機制。變更模型後要重跑課程正反例。

## Related

- Feature FEAT-002-beginner-course
- Task TASK-002-beginner-course

# 2026-12-14-chapter-one-progress

## Status

- Accepted

## Context

- 第一章有十四課，原負載平衡和停機題同屬第 4 課。原七題的草稿和已通過紀錄都須保留。

## Decision

- 以課程陣列決定課號，使用穩定的實作 ID 保留舊版資料。第 4 課兩階段分別使用 balance 與 failover，兩者都通過才計一課。單選及分片作答另存，不污染架構 JSON。
- 直接引用第一章教材的 JSON 作為七題初始架構，經既有解析器驗證。分片熱點題獨立依帳號與單片容量計算，不將按鍵分布混入既有平均分片模型。

## Consequences

- 已完成舊七題者顯示完成六課，保留七個實作紀錄。匯出架構不包含單選及分片題的作答。每個課次可自由重做。

## Related

- Feature FEAT-003-chapter-one-curriculum
- Task TASK-004-chapter-one-in-app
