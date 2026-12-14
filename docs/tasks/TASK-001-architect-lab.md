# TASK-001-architect-lab

## Feature

- FEAT-001-architect-lab

## Repo

- astra / frontend

## Goal

- 交付本機可用的互動式系統設計實驗室，從空白或範例建立、模擬、比較及交換架構。

## Files

- docs/features/FEAT-001-architect-lab.md、docs/tasks/TASK-001-architect-lab.md、docs/sdd/decisions.md、README.md
- .gitignore、package.json、package-lock.json、tsconfig.json、eslint.config.js、playwright.config.ts、index.html、public/mark.svg、scripts/standalone.mjs
- 交付產物 dist/architect-lab.html、dist/architect-lab-source.zip，驗證截圖 test-results/*.png
- src/model.ts、src/scenarios.ts、src/engine.ts、src/analysis.ts、src/storage.ts
- src/main.tsx、src/App.tsx、src/Canvas.tsx、src/Hardware.tsx、src/Panels.tsx、src/Metrics.tsx、src/ui.tsx、src/styles.css
- tests/engine.test.ts、tests/lab.spec.ts

## Plan

1. 使用快取安裝 React、TypeScript、Vite 與測試工具，使用原生 SVG 和指標事件。
2. 建立拓撲、輸入驗證、固定時間步進的容量及延遲模型、故障與分析，撰寫單元測試。
3. 設計可拖曳的等角設備圖，以藍色封包與節點負載計標示實際模擬結果。桌面左側元件庫，中央畫布，下方可收合趨勢列。窄螢幕改用抽屜與觸控操作。
4. 實作歷史、儲存、JSON、情境、故障、即時圖表和基準比較。
5. 以 Node 內嵌 Vite 建置產物，提供可離線開啟的 dist/architect-lab.html。
6. 以 Playwright 實測桌面與行動版，最多兩輪完整檢查。執行建置、靜態檢查與測試，回填紀錄。

## Result

- 已交付 React、TypeScript 和 Vite 前端，含十二種可調元件、SVG 畫布、流量與故障控制、分析和四個教學情境。
- 工作稿自動保留，另有一份手動快照和 JSON 交換。比較基準、排隊狀態及歷史僅存在於當次工作階段。
- 已在 README 記錄安裝、架構、公式、限制及固定流量實驗。另提供離線單檔和原始碼壓縮檔。

## Validation

- 離線乾淨安裝通過，Node 26.15.0、npm 11.21.3。使用本機套件快取與 npm ci --ignore-scripts。一般沙箱的 esbuild 安裝後檢查受限，已以實際建置驗證執行檔。
- npm run lint、npm run typecheck、npm test（13/13）、npm run build 均成功。引擎驗證包含固定重播、流量守恆、容量限制、故障分流、分片、快取、等待與非法拓撲。
- 第一輪 Playwright 4/5 組通過。修正連線鍵盤事件、矮視窗標籤被播放器遮住，以及元件庫底部裁切。連線操作單獨回歸通過。
- 第二輪 npm run test:e2e 6/6 組通過。Vite 預覽與 Chromium 實測空白建圖、拖放、點選和拖曳連線、移動、復原重做、刪除、播放、平移縮放、調參、故障、分析、比較、四情境、存檔重載、JSON 匯出再匯入與錯誤格式、減少動態效果、單檔離線編輯。
- 實際檢查 1440×900、1280×720、390×844、360×740 的瀏覽器截圖，並確認後三者預設架構下標籤與播放器沒有相交。
- 未測 Safari、Firefox、實機觸控、螢幕閱讀器、長時間壓力和所有圖形排列。

## Notes

- 使用工作區上層 docs/templates 的格式。產品文件僅寫入 astra。
