# TASK-004-chapter-one-in-app

## Feature

- [FEAT-003-chapter-one-curriculum](../features/FEAT-003-chapter-one-curriculum.md)

## Repo

- astra / frontend

## Goal

- 開啟「新手教學」就能依第一章目錄選擇、作答及驗收十四課，不必下載練習或另開講義。保留原有草稿與進度。

## Files

- docs/tasks/TASK-004-chapter-one-in-app.md、docs/features/FEAT-003-chapter-one-curriculum.md、docs/interview-prep/chapter-one-practice.md、docs/sdd/decisions.md、README.md
- src/course.ts、src/chapterOne.ts、src/App.tsx、src/Tutorial.tsx、src/ShardBoard.tsx、src/tutorial.css
- tests/course.test.ts、tests/tutorial.spec.ts、public/architect-lab-chapter-one.html
- dist/ 單檔、網站、講義、課程及原始碼壓縮包，test-results/ 測試截圖

## Plan

1. 將課綱和七份起始架構內建到「新手教學」，使用四個單元、十四個課次。原本兩個負載平衡實作改為第 4 課兩階段，保留各自的識別碼。
2. 為新增課次提供觀念、實作、提示、解法、逐項檢查與設計取捨。用故障實驗配合選擇題處理複寫與指標解讀，讓分片熱點可以拖放與點選。結業題對每台主機獨立模擬停機。
3. 更新目錄、進度、課間導航與本機還原，對齊講義與網頁。一般架構不受影響。
4. 撰寫正反例、舊進度相容與桌機、手機實作測試。檢查單檔和畫面，最多兩輪完整檢查。更新文件與壓縮包。

## Result

- 網頁與離線單檔的「新手教學」均提供四單元、十四課及自動判題。第 4 課保留兩個階段，第 5、11 課結合停機與判讀，第 13 課提供拖曳或點選帳號的分片板，第 14 課逐台故障驗收後可匯出作答 JSON。
- 保留七個原實作 ID 與已通關紀錄。原七題全過者顯示 6 / 14，兩個負載平衡實作合計一課。原本的一般工作稿和手動儲存不受影響。
- 桌面入口標示總課數，窄螢幕可在目錄按範圍跳至第 10–14 課。調整結業題平行副本的位置，減少跨線。補充講義隨網站建置複製，更新課綱、指南、README、架構決策及兩份交付包。

## Validation

- npm run lint、npm run typecheck、npm run build 成功。npm test 通過 42 / 42，包含十四課正反例、改變題目條件、故障驗收、分片分配與舊七題相容性。
- 第一輪 npm run test:e2e 通過 10 / 10。查看桌面及手機截圖後，在窄螢幕加入課次捷徑，結業題使用課程建議位置建立平行副本。
- 第二輪 npm run test:e2e 通過 9 / 10。Chromium 在一般畫布手機測試的第一張截圖回報 Page.captureScreenshot 錯誤，未改程式，以 npm run test:e2e -- tests/lab.spec.ts:164 --output=/tmp/astra-004-retry 單獨重跑通過 1 / 1。兩輪的課程測試都通過。
- Chromium 1440×900 與觸控模擬 390×844 從第 1 課操作至 14 / 14，包含兩階段、故障單選、拖放或點選分片、結業架構下載。360×740 驗證跳至末單元、分片進度及重做。1280×720 離線單檔檢查目錄有十四課與草稿重載。從講義啟動模擬器，以舊七題資料驗證 6 / 14 和第 4 課兩份草稿。
- 兩份 ZIP 檢查內容及相對連結，排除 PDF 與其附屬檔。未測實機、其他瀏覽器和實際學習效果。課程不模擬真實複寫、登入狀態與 DNS 切換，開放式設計說明仍需人工判讀。

## Notes

- 原書僅供參考，排除於交付包外。沿用依賴。模擬器未實作的真實資料語意以推演及講解呈現。
