import { z } from 'zod'

export const catalog = {
  client: ['Client', 30000, 1, '產生讀寫請求。多個用戶端均分輸入流量。'],
  dns: ['DNS', 10000, 8, '已快取的解析略過查詢延遲，請求繼續送往下游。'],
  cdn: ['CDN', 12000, 4, '讀取命中時由邊緣節點回應，未命中與寫入送回來源。'],
  lb: ['Load Balancer', 6000, 2, '略過當機或斷線的下一跳，可均分或依容量加權。'],
  gateway: ['API Gateway', 3500, 6, '檢查每個請求並套用限流，超額直接拒絕。'],
  server: ['App Server', 1000, 12, '執行應用邏輯。負載越高，等待處理的時間越長。'],
  worker: ['Worker', 600, 22, '處理背景作業，直接連接佇列時按消費能力取件。'],
  cache: ['Cache', 5000, 2, '讀取命中即可回應，寫入一律穿透。可設定故障時繞過。'],
  queue: ['Message Queue', 2500, 3, '暫存超出派送能力的請求，超過緩衝上限時丟棄。'],
  sql: ['SQL Database', 800, 16, '寫入的交易成本較高，耗用更多容量與處理時間。'],
  nosql: ['NoSQL Database', 2000, 9, '分片可線性增加容量，未計入跨片協調成本。'],
  storage: ['Object Storage', 2200, 38, '物件越大，傳輸時間與頻寬佔用越高。'],
} as const

export type Kind = keyof typeof catalog
export const kinds = Object.keys(catalog) as Kind[]
export const groups = [
  ['網路與入口', kinds.slice(0, 5)], ['運算與處理', kinds.slice(5, 7)], ['資料與儲存', kinds.slice(7)],
] as const
const range = (low: number, high: number) => z.number().min(low).max(high)
const id = z.string().regex(/^n[0-9]{1,8}$/)
const name = z.string().trim().min(1).max(36)
const device = z.object({
  id, name, kind: z.enum(kinds), x: range(-10000, 10000), y: range(-10000, 10000),
  capacity: range(1, 1000000), latency: range(0, 10000), hit: range(0, 100),
  buffer: range(0, 1000000), factor: range(1, 100), limit: range(1, 1000000),
  weighted: z.boolean(), bypass: z.boolean(), down: z.boolean(),
})
const edge = z.object({ from: id, to: id, cut: z.boolean() })
const workload = z.object({
  rps: range(0, 100000), users: range(0, 1000000), read: range(0, 100),
  network: range(0, 2000), pattern: z.enum(['wave', 'steady', 'pulse']),
  surge: z.boolean(), spike: z.boolean(),
})
export const MAX_NODES = 60, MAX_LINKS = 160
export const schema = z.object({
  version: z.literal(1), name, scenario: z.enum(['url', 'feed', 'sale', 'video', 'custom']),
  nodes: z.array(device).max(MAX_NODES), edges: z.array(edge).max(MAX_LINKS), traffic: workload,
})
export type Lab = z.infer<typeof schema>
export type Device = z.infer<typeof device>
export type Edge = z.infer<typeof edge>
export type Traffic = Lab['traffic']
export type Point = { x: number, y: number }
export const linkId = (e: Edge) => e.from + '-' + e.to
export const terminal = (k: Kind) => ['sql', 'nosql', 'storage'].includes(k)
export const cached = (k: Kind) => k === 'cache' || k === 'cdn'
export const canEnd = (k: Kind) => terminal(k) || k === 'server' || k === 'worker'

export function createNode(kind: Kind, n: number, x: number, y: number): Device {
  const [name, capacity, latency] = catalog[kind]
  return {
    id: 'n' + n, kind, name, x, y, capacity, latency, hit: kind === 'dns' ? 90 : 80,
    buffer: 8000, factor: kind === 'sql' ? 2 : 1, limit: 3000, weighted: false, bypass: false, down: false
  }
}

export function topology({ nodes, edges }: Lab) {
  const byId = new Map(nodes.map(n => [n.id, n]))
  if (byId.size !== nodes.length) throw Error('元件編號重複')
  const counts = new Map(nodes.map(n => [n.id, 0]))
  const outgoing = new Map(nodes.map(n => [n.id, [] as Edge[]]))
  for (const e of edges) {
    const src = byId.get(e.from), dst = byId.get(e.to)
    if (!src || !dst) throw Error('連線缺少端點')
    if (src === dst) throw Error('無法連到自己')
    if (terminal(src.kind) || dst.kind === 'client') throw Error('儲存端不能送出請求，Client 只能作為起點')
    const out = outgoing.get(e.from)!
    if (out.some(l => l.to === e.to)) throw Error('這兩個元件已連線')
    out.push(e)
    counts.set(e.to, counts.get(e.to)! + 1)
  }
  const order = nodes.filter(n => !counts.get(n.id))
  for (const n of order) {
    for (const e of outgoing.get(n.id)!) {
      const left = counts.get(e.to)! - 1
      counts.set(e.to, left)
      if (!left) order.push(byId.get(e.to)!)
    }
  }
  if (order.length !== nodes.length) throw Error('連線將形成循環，請選擇其他下游元件')
  return { order, byId, outgoing }
}

export const fmt = (v: number, digits = 0) => v.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
