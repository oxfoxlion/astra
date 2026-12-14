# TASK-002-beginner-course

## Feature

- FEAT-002-beginner-course

## Repo

- astra / frontend

## Goal

- 零基礎學員可看懂元件、在原有畫布作答、取得具體回饋並接續學習，原工作稿不受影響。

## Files

- docs/features/FEAT-002-beginner-course.md、docs/tasks/TASK-002-beginner-course.md、docs/sdd/decisions.md、README.md
- src/course.ts、src/Tutorial.tsx、src/tutorial.css、src/App.tsx、src/Canvas.tsx
- tests/course.test.ts、tests/tutorial.spec.ts、package.json
- dist/architect-lab.html、dist/architect-lab-source.zip、test-results/*.png

## Plan

1. 以收藏服務設計七個小單元，依序學習請求、資料保存、容量、負載平衡、快取、佇列與容錯。
2. 將判題邏輯獨立，檢查有效路徑和固定負載下的結果。重播尖峰、逐台停機驗證備援，避免依賴節點座標、名稱或播放秒數。
3. 建立課程目錄、教學、可拖曳的元件、提示、逐項判題、重做、接續與離開操作，隔離一般工作稿。
4. 驗證每題正反例、桌面拖曳與觸控、進度還原及原功能，更新單檔和壓縮檔，回填結果。

## Result

- 已加入「新手教學」和七課實作，包含情境說明、例子、指定元件、提示、可展開解法、逐項結果與通關回顧。
- 桌面可拖曳或點選元件，窄螢幕可點選加入。「讀懂指標」使用實際數據解釋吞吐量、錯誤率、延遲與負載。
- 每題依指定負載和連線檢查。佇列題重播 8 秒，畢業題逐台停機。各課草稿與曾通關紀錄保留在同一瀏覽器，不改寫一般手動存檔。
- README、架構決策、離線版及原始碼包已更新。未新增依賴。

## Validation

- npm run lint、npm run typecheck、npm run build 通過。npm test 通過 26/26，其中 13 項是本次課程測試。測試發現快取命中率 100% 時浮點誤差導致判題錯誤，已修正並保留反例與邊界測試。
- 第一輪 npm run test:e2e 通過 9/9。檢視桌面和手機實際截圖後調整小螢幕節點標籤和連線說明，避免教學提示遮住操作。
- 第二輪 npm run test:e2e 通過 9/9。Chromium 1440×900 拖曳建圖、錯誤回饋、完整解法、讀取指標、依序通過七課、回到原稿並重新整理驗證進度。1280×720 驗證離線單檔、重做及復原、重載後接續。觸控模擬 390×844 和 360×740 驗證第一、二、五和七課的操作。
- 未測實機、其他瀏覽器與真實新手學習成效。題目採限定拓撲及參數，僅評量本課目標。

## Notes

- 完整瀏覽器驗證最多兩輪，使用繁體中文，沿用現有依賴。
