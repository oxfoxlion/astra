import { canEnd, cached, catalog, fmt, topology, type Lab } from './model.ts'
import { capacity, type Frame } from './engine.ts'

export function analyze(lab: Lab, frame: Frame) {
  const { order, outgoing } = topology(lab)
  const notes: { title: string, body: string, id?: string }[] = []
  const clients = order.filter(n => n.kind === 'client')
  if (!clients.length) notes.push({ title: '沒有請求來源', body: '加入 Client 並連接到提供服務的元件。' })
  if (frame.input < frame.requested && clients.length) notes.push({ title: '同時使用者不足', body: '本秒需求 ' + fmt(frame.requested) + '，僅送出 ' + fmt(frame.input) + '。增加使用者或降低路徑延遲。' })
  // Reachability of each client to a full response, independent of transient faults.
  function reachable(skip?: string) {
    const ok = new Set<string>()
    for (const n of [...order].reverse()) {
      if (n.id === skip) continue
      const out = outgoing.get(n.id)!
      if (out.length ? out.some(e => ok.has(e.to)) : canEnd(n.kind)) ok.add(n.id)
    }
    return ok
  }
  const full = reachable(), used = new Set(clients.map(n => n.id))
  const critical: string[] = []
  for (const n of order) {
    const out = outgoing.get(n.id)!, l = frame.loads[n.id]
    const add = (title: string, body: string) => notes.push({ title: n.name + ' · ' + title, body, id: n.id })
    if (!used.has(n.id)) { add('沒有上游', '尚未連到 Client，無法分擔請求。'); continue }
    for (const e of out) used.add(e.to)
    if (!out.length && !canEnd(n.kind)) add('缺少下游', cached(n.kind) ? '未命中或寫入的請求會失敗，請連到來源。' : '請連接伺服器或資料儲存端。')
    if (n.down) add('已停機', cached(n.kind) && n.bypass ? '已啟用繞過，請留意來源負載。' : '此處拒絕 ' + fmt(l.dropped) + ' req/s，請復原或提供替代路徑。')
    if (out.some(e => e.cut)) add('網路分區', '有 ' + out.filter(e => e.cut).length + ' 條下游連線中斷，請檢查分流。')
    if (l.backlog) add('積壓 ' + fmt(l.backlog) + ' 件', '本秒僅送出 ' + fmt(l.passed) + ' 件。檢查佇列與消費端的容量。')
    if (l.util >= .8) add(l.util >= 1 ? '容量已滿' : '接近上限', '使用率 ' + fmt(l.util * 100, 1) + '%，有效容量 ' + fmt(capacity(n)) + ' 單位/s，丟棄 ' + fmt(l.dropped, 1) + ' req/s。' + (n.kind === 'server' || n.kind === 'worker' ? '新增平行副本並檢查分流。' : n.kind === 'sql' ? '提高容量或在上游增加讀取快取。' : '提高容量或減少輸入。'))
    if (n.kind === 'client' || (cached(n.kind) && n.bypass)) continue
    const without = reachable(n.id)
    if (clients.some(c => full.has(c.id) && !without.has(c.id))) critical.push(n.name)
    if (n.kind === 'lb' && out.length === 1) add('缺少備援', '僅連接一個服務，新增第二個 ' + catalog[lab.nodes.find(x => x.id === out[0].to)!.kind][0] + ' 可分擔故障流量。')
  }
  if (critical.length) notes.push({ title: '單點故障風險', body: critical.join('、') + ' 各自停機都會讓至少一個 Client 失去完整回源路徑。增加獨立路徑並用負載平衡器切換。' })
  return notes
}
