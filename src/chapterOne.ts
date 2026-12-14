import replication from '../docs/practice/chapter-one/05-replication.json' with { type: 'json' }
import cdn from '../docs/practice/chapter-one/07-cdn.json' with { type: 'json' }
import session from '../docs/practice/chapter-one/08-session.json' with { type: 'json' }
import regions from '../docs/practice/chapter-one/09-regions.json' with { type: 'json' }
import incident from '../docs/practice/chapter-one/11-incident.json' with { type: 'json' }
import sharding from '../docs/practice/chapter-one/12-sharding.json' with { type: 'json' }
import capstone from '../docs/practice/chapter-one/14-capstone.json' with { type: 'json' }
import { parseLab } from './storage.ts'
import { blank } from './scenarios.ts'
import type { Exercise } from './course.ts'

const initial = (data: unknown) => parseLab(JSON.stringify(data))

export const chapter: Record<string, Exercise> = {
  replication: {
    id: 'replication', title: '資料庫分流與複寫',
    question: '把請求分給兩個資料庫，就有備份了嗎？',
    theory: '普通分支會把讀寫平均分出去。複寫則要讓副本收到主庫的資料變更。常見做法是只向主庫寫入，讓讀取副本分攤查詢。副本更新可能有延遲。',
    example: '每秒 1,000 次請求中有 900 讀、100 寫。觀察兩條連線，停掉一庫，比較還有多少請求成功。畫布只計算分流，主從複寫請用下題推演。',
    task: '保留起始設計，點任一 SQL 開啟「模擬停機」，維持停機並回答下題。',
    quiz: {
      prompt: '若改成一主兩讀，正常時如何分配？',
      options: ['三庫各自處理三分之一的讀寫', '主庫接 100 寫，兩個副本各接 450 讀', '每個副本各接 100 寫，主庫只讀'],
      correct: 1
    },
    hint: '普通分支不會替故障節點改道。想想誰負責寫入，再把查詢分給兩個讀取副本。',
    solution: '點 SQL B 開啟「模擬停機」，關閉設定。選主庫接 100 寫、兩個副本各接 450 讀。原畫布的失敗率是 50%。',
    takeaway: '若只剩一個讀取副本，900 讀會超過單庫容量 800。剛寫入的書籤也可能尚未複寫，可暫時回主庫讀取。主庫故障時要先隔離舊寫入端再升級副本。',
    parts: [], initial: initial(replication)
  },
  cdn: {
    id: 'cdn', title: '用 CDN 加速縮圖',
    question: '兩千人同時打開縮圖，來源只能服務五百人？',
    theory: '內容傳遞網路（CDN）會在靠近讀者的地方暫存靜態檔案。只有找不到縮圖時才向來源下載，這叫回源。開啟繞過可在 CDN 停機時直接找來源。',
    example: '全部都是讀取。若命中 80%，每秒仍有 2,000 × 20% = 400 次回源。這題只估算流量。',
    task: '刪除直連，插入 CDN，讓每秒回源最多 300。保留來源容量 500、物件大小 1 MB，開啟 CDN「故障時繞過」。保持在線交卷。',
    hint: '點原本兩個節點間的線，選「刪除連線」。把兩千次讀取扣掉允許的回源量，再算出需要命中幾成。',
    solution: '連成 Client → CDN → Object Storage。選取 CDN，把快取命中率調至至少 85%，打開「故障時繞過」。',
    takeaway: '繞過 CDN 後，來源每秒仍只能處理 500 次。更新縮圖可用新版本檔名，避免讀者看到舊快取。',
    parts: ['cdn', 'client', 'storage'], initial: initial(cdn)
  },
  session: {
    id: 'session', title: '無狀態服務與登入',
    question: '換一台主機，為什麼要重新登入？',
    theory: '登入狀態（Session）記錄使用者是誰。若它只存在 A 主機，B 無法辨識同一個人。把狀態移出主機，任何健康主機都能查同一份資料，稱為無狀態應用層。',
    example: '負載平衡器平時分給兩台各 400 req/s，少一台時剩下的要接 800。這裡用 NoSQL 代表登入資料庫，只驗證路徑與容量。',
    task: '保留兩台 App Server 和同一入口。刪除一個獨立狀態庫，讓兩台主機都連到唯一的 NoSQL。交卷時會分別讓每台主機停機。',
    hint: '刪掉 Session B 會移除它的連線。現在 B 主機應去哪裡讀取 A 寫入的登入紀錄？',
    solution: '刪掉 Session B。按「連線」，先點 App Server B，再點 Session A。檢查兩台主機都連到 Session A，恢復所有元件再交卷。',
    takeaway: '應用主機隨時能被替換，但共用狀態庫也成了單點。真實登入仍要驗證識別碼、到期與登出行為。',
    parts: ['server', 'nosql', 'client', 'lb'], initial: initial(session)
  },
  regions: {
    id: 'regions', title: '跨機房切換流量',
    question: '整個 B 區無法服務時，A 區撐得住嗎？',
    theory: '兩群使用者平時各連到附近的機房。入口失效後，可用地理 DNS 把新請求導向健康區域。這裡用手動改線代表切換完成，不模擬 DNS 快取或跨區複寫。',
    example: '兩個 Client 會平分總流量。B 區停機後 A 區每秒除了原有的 500 次，還要接下另外 500 次。',
    task: '保留原節點和容量。讓「入口 B」與「App Server B」停機，把 Client B 改接到健康入口。B 區維持停機，讓全部 1,000 req/s 成功。',
    hint: '在兩個 B 區元件上分別開啟「模擬停機」。Client B 必須保持在線。移除舊連線，否則部分請求仍會被送到故障入口。',
    solution: '停掉入口 B 和 App Server B，保留兩者間的線。刪除 Client B → 入口 B，改接 Client B → 入口 A。不要改 A 區的原連線。',
    takeaway: 'A 區使用率由 40% 升到 80%。切換還要確認資料有同步、兩區部署版本相容，以及舊 DNS 紀錄何時到期。',
    parts: [], initial: initial(regions)
  },
  incident: {
    id: 'incident', title: '診斷延遲下降的事故',
    question: 'P95 變低，可以宣布服務變快了嗎？',
    theory: '把成功請求的延遲從短排到長，取第 95 百分位就是這裡的 P95。若慢的請求全失敗，只留下快的樣本，這個指標也會下降。',
    example: '先記下 1,200 req/s 時的成功量和 P95。停掉 SQL 後，看看哪些請求還能成功。可用「讀懂指標」查看當下的數據。',
    task: '保留原架構與參數，只讓 SQL Database 停機。對照 P95、成功量和錯誤率，選出正確的事故解讀。',
    quiz: {
      prompt: '這次的 P95 為什麼下降？',
      options: ['快取命中率自動提高', '資料庫處理寫入更快', '只有命中快取的請求還能成功'],
      correct: 2
    },
    hint: '90% 是讀取，其中 80% 命中快取。未命中與寫入都需要 SQL。失敗請求不列入延遲樣本。',
    solution: '點 SQL Database 開啟「模擬停機」。只剩 1,200 × 90% × 80% = 864 次快取命中能成功。選擇只剩快取命中的答案。',
    takeaway: '查日誌中的請求 ID、下游錯誤與部署版本。同時監控寫入成功率，若新版本持續寫入失敗，應自動停止擴大部署。',
    parts: [], initial: initial(incident)
  },
  sharding: {
    id: 'sharding', title: '資料庫水平分片',
    question: '單一資料庫放不下所有人的書籤，怎麼辦？',
    theory: '複寫讓不同資料庫持有相同資料。分片將不同資料分給不同的儲存位置，例如按帳號編號決定書籤存在哪一片。這裡先假設流量完全均勻。',
    example: '每片每秒最多處理 800 次。兩片可處理 1,600 次，但需求是 2,400 次。要留下 25% 餘裕，每片應接多少？',
    task: '只調整 NoSQL Database 的「分片數」。找出能完成全部 2,400 req/s，且資料層使用率不超過 75% 的最少片數。',
    hint: '先算每片可用容量 800 × 75%，再用總需求除以可用容量。有餘數要再多一片。',
    solution: '點 NoSQL Database，把分片數改成 4。三片正好滿載，四片時每片處理 600 次，使用率 75%。',
    takeaway: '均勻分片時，增加片數能分散容量需求。下一課會讓你看到總容量足夠，個別分片卻仍然過載的情形。',
    parts: [], initial: initial(sharding)
  },
  hotspot: {
    id: 'hotspot', title: '找出分片熱點',
    question: '整體只用掉 75%，為什麼仍會丟請求？',
    theory: '分片鍵決定資料歸屬。這次用帳號編號除以 4 的餘數選片。把每個帳號的流量放到對應的分片，再對照每片每秒 800 次的容量。',
    example: '例如 17 ÷ 4 餘 1，應放到第 1 片。同一帳號的請求全進同一片。即使其他分片有空間，也不能接手該帳號。',
    task: '依帳號除以 4 的餘數，將七個帳號分到第 0 至 3 片。觀察哪一片過載、每秒會丟棄多少請求。',
    hint: '100 可以被 4 整除，下一個能整除的是 104。紅色的過載警示是要觀察的現象，請依餘數放置。',
    solution: '第 0 片放 100、104、108、112。第 1、2、3 片依序放 101、102、103。第 0 片每秒收到 1,800 次，超過容量 1,000 次。',
    takeaway: '可考慮改按書籤 ID 分片，把同一帳號的收藏分散，但列出這個人的收藏就可能需要跨片查詢。換分片鍵也要安排搬移和驗證資料。',
    parts: [], initial: blank
  },
  capstone: {
    id: 'capstone', title: '畢業挑戰 · 百萬帳號',
    question: '一百萬個帳號，尖峰每秒有多少請求？',
    theory: '假設尖峰有 1.2% 的帳號活躍，每人每 6 秒請求一次。先算同時活躍的人數，再除以間隔秒數。90% 為讀取，寫入耗費兩倍 SQL 容量。',
    example: '預算為一個入口、最多四台容量 1,000 的 App Server、一個共享 Cache 和一個容量 800 的 SQL。快取命中率上限 90%。',
    task: '讓入口分流給各主機，主機經共用快取連到 SQL。找出最少主機與最低整數命中率。平時與任一台主機停機時都要完成 2,000 req/s，最高負載不得超過 80%。',
    hint: '先把兩台主機直連 SQL 的線刪除，接好共用快取，再用「新增平行副本」複製已接線的主機。SQL 的 640 單位預算要先扣掉 200 次寫入的成本。',
    solution: 'Client → Load Balancer → 四台並聯 App Server → 同一 Cache → SQL。Cache 命中率 87%。任一台停機後其餘各接約 667。SQL 收到 234 讀、200 寫，使用 634 / 800 單位。',
    takeaway: '你已驗證單一應用主機故障。再試著停掉 SQL 或 Cache，找出共享單點。縮圖下載可走 CDN，製作縮圖可交給佇列與 Worker，兩者可以各自擴充。',
    parts: ['server', 'cache', 'lb', 'client', 'sql'], initial: initial(capstone)
  }
}

export const accounts = [100, 101, 104, 102, 108, 103, 112].map(id => ({ id, rate: id % 4 === 0 ? 450 : 200 }))
export const shardCapacity = 800

export function shardStats(placements: number[]) {
  return Array.from({ length: 4 }, (_, shard) => {
    const users = accounts.filter((_, i) => placements[i] === shard)
    const demand = users.reduce((sum, account) => sum + account.rate, 0)
    return { shard, users, demand, dropped: Math.max(0, demand - shardCapacity) }
  })
}
