# TASK-003-chapter-one-curriculum

## Feature

- [FEAT-003-chapter-one-curriculum](../features/FEAT-003-chapter-one-curriculum.md)

## Repo

- astra / frontend，課程規劃與練習素材

## Goal

- 依使用者提供的 Alex Xu 第二版第一章，規劃讓新手沿著同一個書籤服務逐步學會系統擴充的課程。每個主題要有問題、操作、驗收依據和設計取捨。

## Files

- docs/features/FEAT-003-chapter-one-curriculum.md
- docs/tasks/TASK-003-chapter-one-curriculum.md
- docs/interview-prep/chapter-one-practice.md
- docs/practice/chapter-one/05-replication.json、07-cdn.json、08-session.json、09-regions.json、11-incident.json、12-sharding.json、14-capstone.json
- README.md、dist/architect-lab-chapter-one.html、dist/architect-lab-chapter-one.zip
- 驗證期間暫用 tests/chapter-one.spec.ts 與 /tmp 下的測試截圖，執行後移除暫存測試，不讓專案一般測試依賴另行製作的講義。

## Plan

1. 核對 PDF 第 5–33 頁、章節圖示與原七課，整理可沿用的畫布題和缺少的行為。
2. 編排四單元十四課。保留書籤案例，以第一次遇到的服務問題串連新概念，將原畢業題轉為階段評量。
3. 製作現有畫布可載入的補充題和獨立解題指南。對於不能模擬的機制，明確分開觀察結果和紙上推演。
4. 將課綱與指南合成可離線閱讀的 HTML 講義，提供課次導覽、起始檔下載和可展開的解答，與原單檔模擬器一起封裝。
5. 以既有 JSON 驗證器和模擬引擎核對各練習，驗證章節對照、相對連結、封裝、答案及瀏覽器中的講義操作，回填結果。

## Result

- 依 PDF 頁序 5–33 規劃四單元、十四課，涵蓋單機、資料層、擴充、複寫、快取、CDN、狀態、跨區、佇列、維運、分片與設計審查。書籤案例與習題參數由課程自行設計。
- 沿用七道內建題，其中兩題合併到課綱 04。另提供七道可匯入的畫布練習和一道分片熱點推演。解題指南包含每課解說、結業量表及七個專案追問。
- HTML 講義內嵌起始檔、可點選的請求路徑與可展開的解答。解壓縮後先開 dist/architect-lab-chapter-one.html，按「開啟模擬器」使用同目錄原單檔。兩份 HTML、三份 Markdown 和七份 JSON 一起放在 dist/architect-lab-chapter-one.zip。
- 在 README 補充課程入口與操作。一般建置不會重製講義和課程包，重建 dist 前請保留獨立副本。可編輯的原始教材和練習檔保存在 docs。

## Validation

- 以 pdftotext 檢視第一章並對照起點與總結架構圖，確認章節次序與頁碼。課綱和指南均有 01–14 的對應題目。README 和三份 Markdown 合計 22 個本機連結、HTML 的 24 個頁內連結皆有目標。
- 七份 JSON 均通過 parseLab。另以 Node 暫時腳本呼叫 step，重播 30 組起始、修改及故障條件，每組 60 秒，逐秒核對成功量、錯誤率與流量守恆。第 11 課 SQL 故障時為 864 req/s、28% 錯誤。第 14 課四台應用主機、87% 命中率，正常和逐台停機皆為 2,000 req/s、0% 錯誤、79.25% 最高負載。86% 命中率時最高負載 81.5%，三台主機失去一台時負載 100%，兩組均未達題目標準。
- npm test 通過 26/26。npm run lint 與 npm run typecheck 通過。本次沒有改應用程式，沿用原有建置產物，未重跑完整 Build 或全站 E2E。
- 透過 npm run test:e2e 執行單一暫存 Playwright 測試，通過 1/1。Chromium 離線開啟講義與模擬器，1440×900、390×844 皆驗證圖示導覽、課次切換、解說展開及無頁面水平溢出，並檢視實際截圖。桌面下載七題、手機模擬下載第 14 題，逐一比對檔案內容、匯入後名稱與節點及連線數。沒有外部 HTTP 請求。驗證後移除暫存測試。
- 練習包以明確檔名清單封裝，核對 ZIP 內容與原始檔案一致。未在真實手機、其他瀏覽器或新手班級試教。人工評量和補充設計圖沒有自動判題。

## Notes

- 本次交付課程規劃與教材。保留既有七課、評分規則和使用者進度，沒有更動應用程式或引擎。原書僅供本機對照，練習包不含原書或其圖版。
