import test from 'node:test'
import assert from 'node:assert/strict'
import { step, start } from '../src/engine.ts'
import { analyze } from '../src/analysis.ts'
import { blank, lessons } from '../src/scenarios.ts'
import { parseLab } from '../src/storage.ts'
import { createNode, topology } from '../src/model.ts'

function sample(index = 0) {
  const lab = structuredClone(lessons[index].lab)
  lab.traffic.pattern = 'steady'
  return lab
}
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b)
test('所有情境可重播且每秒輸入與積壓守恆', () => {
  for (const { lab } of lessons) {
    const frames = start(lab, true)
    assert.deepEqual(frames, start(parseLab(JSON.stringify(lab)), true))
    for (const [i, f] of frames.entries()) {
      near(f.input + (frames[i - 1]?.backlog ?? 0), f.throughput + f.dropped + f.backlog)
      assert.ok(f.avg > 0 && f.p95 > 0 && f.peak <= 100)
    }
  }
})
test('兩台分流，少一台則轉移並過載，錯誤傳回上游', () => {
  const lab = sample()
  const ok = step(lab)
  near(ok.flows['n1-n2'], 600)
  lab.nodes[2].down = true
  const failed = step(lab)
  near(failed.flows['n1-n3'], 1200)
  near(failed.dropped, 200)
  near(failed.loads.n0.impact, 200)
  assert.ok(ok.throughput > failed.throughput && failed.avg > ok.avg)
})
test('加權分流避開小型伺服器過載', () => {
  const lab = sample()
  lab.nodes[2].capacity = 400
  assert.ok(step(lab).dropped > 0)
  lab.nodes[1].weighted = true
  near(step(lab).dropped, 0)
})
test('快取只攔截讀取，失效時可繞過，資料庫中斷只影響回源', () => {
  const lab = sample()
  const ok = step(lab)
  near(ok.loads.n4.hits, 864)
  near(ok.loads.n5.input, 336)
  lab.nodes[5].down = true
  near(step(lab).error, 28)
  lab.nodes[5].down = false
  lab.nodes[4].down = true
  near(step(lab).error, 100)
  lab.nodes[4].bypass = true
  const failed = step(lab)
  assert.ok(failed.error > 0 && failed.error < 100 && ok.throughput > failed.throughput)
  lab.nodes[4].down = false
  lab.traffic.read = 0
  near(step(lab).loads.n4.hits, 0)
})
test('佇列依消費端能力暫存，滿載丟棄，減少輸入後消化舊件', () => {
  const lab = sample(2)
  lab.traffic.rps = 1500
  lab.nodes[2].buffer = 700
  const a = step(lab), b = step(lab, a)
  near(a.backlog, 600)
  near(b.backlog, 700)
  near(b.dropped, 500)
  lab.traffic.rps = 0
  const c = step(lab, b)
  near(c.throughput, 700)
  near(c.backlog, 0)
  assert.ok(c.p95 > 1000)
})
test('使用者限制、網路延遲與突發流量改變結果', () => {
  const lab = sample()
  const ok = step(lab)
  lab.traffic.spike = true
  assert.ok(step(lab).p95 > ok.p95 + 400)
  lab.traffic.users = 1
  near(step(lab, ok).input, 1000 / ok.avg)
  lab.traffic.surge = true
  near(step(lab).requested, 3600)
})
test('網路分區對未具備健康檢查的路徑造成損失', () => {
  const lab = sample(3)
  lab.edges[2].cut = true
  near(step(lab).dropped, step(lab).loads.n3.input + 6500 * (1 - .99 * .92) / 2)
})
test('拓撲分析找出單點，新增平行伺服器可解除單機飽和', () => {
  const lab = sample(1)
  lab.nodes[2].capacity = 1200
  const before = step(lab)
  const risks = () => analyze(lab, step(lab)).find(n => n.title === '單點故障風險')?.body
  assert.ok(risks()?.includes('App Server'))
  lab.nodes.push(createNode('server', 5, 200, 250))
  lab.edges.push({ from: 'n1', to: 'n5', cut: false }, { from: 'n5', to: 'n3', cut: false })
  assert.ok(!risks()?.includes('App Server') && step(lab).throughput > before.throughput)
})
test('拒絕不合法格式、範圍、循環、重複、反向、缺少端點', () => {
  const lab = sample()
  assert.throws(() => parseLab('{'))
  assert.throws(() => parseLab(JSON.stringify({ ...lab, traffic: { ...lab.traffic, rps: -2 } })))
  for (const [from, to] of [['n1', 'n1'], ['n4', 'n1'], ['n0', 'n1'], ['n5', 'n0'], ['n0', 'n8']]) {
    assert.throws(() => topology({ ...lab, edges: [...lab.edges, { from, to, cut: false }] }))
  }
  near(step(blank).input, 0)
})
test('DNS 命中節省延遲，物件大小提高回源成本', () => {
  const lab = sample(3)
  lab.nodes[1].hit = 0
  const before = step(lab)
  lab.nodes[1].hit = 100
  const hit = step(lab)
  assert.ok(hit.avg < before.avg)
  near(hit.throughput, before.throughput)
  lab.nodes[3].factor = 50
  assert.ok(step(lab).dropped > hit.dropped)
})
test('分片與 Gateway 限流會轉移拒絕位置', () => {
  const lab = sample(1)
  lab.traffic.read = 0
  near(step(lab).loads.n4.dropped, 950)
  lab.nodes[4].factor = 2
  near(step(lab).dropped, 0)
  lab.nodes[1].limit = 1000
  near(step(lab).loads.n1.dropped, 900)
  near(step(lab).loads.n4.dropped, 0)
})
test('消費端離線時緩衝保留工作，再上線可以繼續消化', () => {
  const lab = sample(2)
  lab.nodes[3].down = true
  const blocked = step(lab)
  near(blocked.backlog, 720)
  near(blocked.throughput, 0)
  lab.nodes[3].down = false
  const after = step(lab, blocked)
  near(after.backlog, 540)
  near(after.throughput, 900)
})
test('固定流量下在伺服器與資料庫之間新增 Cache 可降低失敗率', () => {
  const lab = sample()
  const without = { ...lab, nodes: lab.nodes.filter(n => n.kind !== 'cache'), edges: lab.edges.slice(0, -1).map(e => e.to === 'n4' ? { ...e, to: 'n5' } : e) }
  assert.ok(step(lab).error < step(without).error)
  assert.ok(step(lab).throughput > step(without).throughput)
})
