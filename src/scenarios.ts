import { createNode, type Device, type Kind, type Lab, type Traffic } from './model.ts'

export const baseTraffic: Traffic = { rps: 1200, users: 500, read: 90, network: 4, pattern: 'wave', surge: false, spike: false }
export const blank: Lab = { version: 1, scenario: 'custom', name: '未命名架構', nodes: [], edges: [], traffic: { ...baseTraffic, pattern: 'steady' } }
type Lesson = { lab: Lab, background: string, goal: string, experiments: string[], trade: string }
type Item = [Kind, number, number, Partial<Device>?]
function make(scenario: Lab['scenario'], name: string, items: Item[], links: number[][], traffic: Partial<Traffic> = {}): Lab {
  return {
    ...blank, scenario, name, traffic: { ...baseTraffic, ...traffic },
    nodes: items.map(([kind, x, y, props], i) => ({ ...createNode(kind, i, x, y), ...props })),
    edges: links.map(([a, b]) => ({ from: 'n' + a, to: 'n' + b, cut: false }))
  }
}
export const lessons: Lesson[] = [
  {
    lab: make('url', 'URL Shortener', [
      ['client', -444, 0], ['lb', -222, 0], ['server', 0, -124, { name: 'App Server 01' }],
      ['server', 0, 124, { name: 'App Server 02' }], ['cache', 222, 0], ['sql', 444, 0],
    ], [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5]]),
    background: '短網址服務需要快速將訪客導向原始網址。每十次請求約有一次建立新連結。',
    goal: '找出快取能保護資料庫的最低命中率，並確認備援能否接住單機故障後的流量。',
    experiments: ['將流量改為固定，記錄基準，再把 Cache 命中率降至 20%，觀察 SQL 的負載。', '恢復命中率，讓 App Server 01 當機。為另一台伺服器新增平行副本，再比較錯誤率。'],
    trade: '提高命中率會減少資料庫查詢，實務上也要處理網址變更後的快取失效。增加副本能吸收瞬間流量，但會增加閒置成本。'
  },
  {
    lab: make('feed', 'Social Media Feed', [
      ['client', -444, 0], ['gateway', -222, 0], ['server', 0, 0, { capacity: 2400 }], ['cache', 222, 0, { hit: 60 }], ['nosql', 444, 0, { capacity: 950 }],
    ], [[0, 1], [1, 2], [2, 3], [3, 4]], { rps: 1900, read: 85 }),
    background: '動態牆持續收到刷新和發文請求。熱門內容重複讀取，新貼文則直接寫入儲存層。',
    goal: '區分寫入熱點與讀取快取的成效，找出限流對資料庫的保護作用。',
    experiments: ['記錄基準，將讀取比例降至 40%，觀察 NoSQL 的丟棄量。', '將 NoSQL 分片數提高到 2，再降低 Gateway 限流值，找出誰先拒絕請求。'],
    trade: '分片提升寫入容量，卻使跨片排序與合併成本增加。限流能保護下游，同時也會拒絕部分讀者。'
  },
  {
    lab: make('sale', 'E-commerce Flash Sale', [
      ['client', -444, 0], ['gateway', -222, 0], ['queue', 0, 0, { buffer: 2500 }], ['worker', 222, 0, { capacity: 900 }], ['sql', 444, 0, { capacity: 3000 }],
    ], [[0, 1], [1, 2], [2, 3], [3, 4]], { rps: 720, read: 10, pattern: 'pulse', users: 20000 }),
    background: '限時開賣每隔 20 秒湧入一波訂單。訂單先排隊，再由背景程序寫入庫存資料庫。',
    goal: '在尖峰觀察佇列累積，區分接受訂單與完成訂單。',
    experiments: ['觀察至少 20 秒，記錄積壓與 P95，再將緩衝上限降至 300。', '為 Worker 新增平行副本，觀察下一次尖峰是否將瓶頸推向 SQL。'],
    trade: '大緩衝能吸收短期尖峰，也會延長等待。加快消費可能超過庫存交易的寫入上限。'
  },
  {
    lab: make('video', 'Video Streaming Platform', [
      ['client', -444, 0], ['dns', -222, 0], ['cdn', 0, 0, { hit: 92 }], ['storage', 222, -124, { name: 'Origin 01', factor: 4 }], ['storage', 222, 124, { name: 'Origin 02', factor: 4 }],
    ], [[0, 1], [1, 2], [2, 3], [2, 4]], { rps: 6500, read: 99, users: 3000 }),
    background: '觀眾持續下載影片片段。邊緣節點回應熱門片段，兩個來源儲存庫負責其他請求。',
    goal: '比較邊緣命中和回源的尾端延遲，估計來源可承受的回源率。',
    experiments: ['先記錄基準，再將 CDN 命中率降至 70%，觀察兩個來源的負載。', '切斷其中一條回源連線，將命中率提高至 98%，比較失敗比例。'],
    trade: '快取熱門片段可以節省回源頻寬，但長尾影片仍需要來源容量。多個來源仍需搭配健康檢查才能自動切換。'
  },
]
