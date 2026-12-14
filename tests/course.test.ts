import { test } from 'node:test'
import assert from 'node:assert/strict'
import { course, grade, failover, passedLesson } from '../src/course.ts'
import { createNode, type Kind, type Lab } from '../src/model.ts'
import { step } from '../src/engine.ts'
import { accounts, shardStats } from '../src/chapterOne.ts'
import { parseLab } from '../src/storage.ts'

function answer(kinds: Kind[], links?: number[][]): Lab {
  const nodes = kinds.map((k, i) => ({
    ...createNode(k, i + 20, -i * 200, 13), name: '自訂' + i
  }))
  return {
    ...course[0].initial, nodes,
    edges: (links ?? kinds.slice(1).map((_, i) => [i, i + 1])).map(([a, b]) => ({
      from: nodes[a].id, to: nodes[b].id, cut: false
    }))
  }
}

const machines = (count: number) => answer(['client', 'lb', ...Array<Kind>(count).fill('server')],
  [[0, 1], ...Array.from({ length: count }, (_, i) => [1, i + 2])])
const cached = answer(['client', 'server', 'cache', 'sql'])
cached.nodes[2].hit = 90
const initial = (id: string) => structuredClone(course.find(l => l.id === id)!.initial)
const offline = (id: string, ...indices: number[]) => {
  const lab = initial(id)
  for (const i of indices) lab.nodes[i].down = true
  return lab
}
const regions = offline('regions', 4, 5)
regions.edges.find(e => e.from === 'n3')!.to = 'n1'
const cdn = answer(['client', 'cdn', 'storage'])
Object.assign(cdn.nodes[1], { bypass: true, hit: 85 })
cdn.nodes[2].capacity = 500
const sharding = initial('sharding')
sharding.nodes[2].factor = 4
const shared = answer(['client', 'lb', 'server', 'server', 'nosql'], [[0,1],[1,2],[1,3],[2,4],[3,4]])
const capstone = answer(['client','lb','server','server','server','server','cache','sql'],
  [[0,1], ...[2,3,4,5].flatMap(i => [[1,i], [i,6]]), [6,7]])
capstone.nodes[6].hit = 87
const responses: Record<string, number[]> = { replication: [1], incident: [2] }
const solutions: Record<string, Lab> = {
  request: answer(['client', 'server']),
  database: answer(['client', 'server', 'sql']),
  capacity: answer(['client', 'server']),
  balance: machines(2),
  cache: cached,
  queue: answer(['client', 'queue', 'worker']),
  failover: machines(3),
  replication: offline('replication', 2),
  cdn, session: shared, regions,
  incident: offline('incident', 5),
  sharding, capstone
}

const lessons = [...course, failover]
const passes = (id: string, lab: Lab, response = responses[id]) =>
  grade(lessons.find(l => l.id === id)!, lab, response).every(c => c.pass)

for (const lesson of lessons.filter(item => item.id !== 'hotspot')) {
  test(lesson.title + ' · 初始配置未通過，自由排列的有效答案可通過', () => {
    assert.equal(passes(lesson.id, lesson.initial), false)
    const lab = parseLab(JSON.stringify(solutions[lesson.id]))
    lab.nodes.reverse()
    lab.edges.reverse()
    const snapshot = structuredClone(lab)
    const result = grade(lesson, lab, responses[lesson.id])
    assert.ok(result.length >= 2)
    assert.ok(result.every(c => c.pass), JSON.stringify(result))
    assert.deepEqual(lab, snapshot)
    lab.edges[0].cut = true
    assert.equal(passes(lesson.id, lab), false)
  })
}
test('只擺放沒有連線、繞過伺服器或未接 SQL 均不能過關', () => {
  const lab = answer(['client', 'server'], [])
  assert.ok(!passes('request', lab))
  assert.ok(!passes('database', answer(['client', 'server', 'sql'], [[0, 2]])))
  assert.ok(!passes('database', solutions.request))
})
test('無法調低需求或偽造節點名稱通過容量題', () => {
  const lab = answer(['client', 'server'])
  lab.nodes[1].capacity = 799
  lab.traffic = { ...lab.traffic, rps: 1 }
  assert.ok(!passes('capacity', lab))
  lab.nodes[1].capacity = 800
  assert.ok(passes('capacity', lab))
  lab.nodes[1].kind = 'worker'
  lab.nodes[1].name = 'App Server'
  assert.ok(!passes('capacity', lab))
})
test('分流題檢查實際流量與容量上限', () => {
  const lab = machines(2)
  lab.nodes[1].weighted = true
  lab.nodes[2].capacity = 900
  assert.ok(!passes('balance', lab))
  lab.nodes[2].capacity = 1001
  lab.nodes[1].weighted = false
  assert.ok(!passes('balance', lab))
})
test('快取題驗證命中率與回源，不能加大 SQL 容量取代快取', () => {
  const lab = structuredClone(cached)
  lab.nodes[2].hit = 89
  lab.nodes[3].capacity = 100000
  assert.ok(!passes('cache', lab))
  lab.nodes[2].hit = 100
  assert.ok(passes('cache', lab))
  lab.nodes[3].down = true
  assert.ok(!passes('cache', lab))
})
test('佇列必須在八秒內完成工作，不能只撐過第一秒', () => {
  const lab = structuredClone(solutions.queue)
  lab.nodes[1].buffer = 1199
  assert.ok(!passes('queue', lab))
  lab.nodes[1].buffer = 1200
  assert.ok(passes('queue', lab))
  lab.nodes[1].capacity = 599
  assert.ok(!passes('queue', lab))
})
test('停機備援題能識別平時夠用、失去任何一台就過載的設計', () => {
  const lesson = failover
  const lab = machines(2)
  assert.equal(step({ ...lab, traffic: lesson.initial.traffic }).dropped, 0)
  const checks = grade(lesson, lab, responses[lesson.id])
  assert.equal(checks.filter(c => !c.pass && c.title.endsWith('停機')).length, 2)
  const three = machines(3)
  three.nodes[2].capacity = 799
  assert.ok(!passes('failover', three))
  assert.ok(!passes('failover', machines(4)))
})

test('十四課與舊七題進度對應', () => {
  assert.deepEqual(course.map(c => c.id), ['request','database','capacity','balance','replication','cache',
    'cdn','session','regions','queue','incident','sharding','hotspot','capstone'])
  const old = ['request','database','capacity','balance','cache','queue','failover']
  assert.equal(course.filter(l => passedLesson(l, old)).length, 6)
  assert.ok(!passedLesson(course[3], ['failover']))
  assert.ok(!passedLesson(course[3], ['balance']))
  assert.ok(passedLesson(course[3], ['failover','balance']))
})
test('故障推演還須判讀結果，不能只選答案或改動初始參數', () => {
  for (const id of ['replication', 'incident']) {
    assert.ok(!passes(id, solutions[id], []))
    assert.ok(!passes(id, solutions[id], [0]))
    const changed = structuredClone(solutions[id])
    changed.nodes[1].capacity++
    assert.ok(!passes(id, changed))
  }
  assert.ok(passes('replication', offline('replication', 3)))
  assert.ok(!passes('replication', offline('replication', 2, 3)))
  assert.ok(!passes('incident', offline('incident', 4)))
})
test('CDN 要兼顧回源預算和故障繞過', () => {
  const origin = structuredClone(cdn)
  origin.nodes[1].hit = 84
  assert.ok(!passes('cdn', origin))
  origin.nodes[1].hit = 85
  origin.nodes[1].bypass = false
  assert.ok(!passes('cdn', origin))
})
test('無狀態題不接受缺少儲存的分支或接不住流量的單機', () => {
  const lab = structuredClone(shared)
  lab.nodes[2].capacity = 799
  assert.ok(!passes('session', lab))
  lab.nodes[2].capacity = 1000
  lab.edges.pop()
  assert.ok(!passes('session', lab))
})
test('跨區切換必須保留故障和原有容量', () => {
  const lab = structuredClone(regions)
  lab.nodes[4].down = false
  assert.ok(!passes('regions',lab))
  lab.nodes[4].down = true
  lab.nodes[2].capacity++
  assert.ok(!passes('regions',lab))
})
test('三片沒有餘裕，五片超過最小預算', () => {
  const db = structuredClone(sharding)
  for (const f of [3,5]) {
    db.nodes[2].factor = f
    assert.ok(!passes('sharding',db))
  }
})
test('分片熱點依真實帳號分配計算，均分或缺答都不通過', () => {
  const lab = initial('hotspot')
  const correct = accounts.map(a => a.id % 4)
  const stats = shardStats(correct)
  assert.deepEqual(stats.map(s => s.demand), [1800,200,200,200])
  assert.deepEqual(stats.map(s => s.dropped), [1000,0,0,0])
  assert.ok(passes('hotspot',lab,correct))
  assert.ok(!passes('hotspot',lab,[]))
  assert.ok(!passes('hotspot',lab,correct.slice(1)))
  assert.ok(!passes('hotspot',lab,correct.map((_, i) => i % 4)))
})
test('結業要求最低命中率，固定 SQL 成本且每條路徑都經過 Cache', () => {
  const lab = structuredClone(capstone)
  for (const hit of [86,88,91]) {
    lab.nodes[6].hit = hit
    assert.ok(!passes('capstone', lab))
  }
  lab.nodes[6].hit = 87
  lab.nodes[7].factor = 1
  assert.ok(!passes('capstone',lab))
  lab.nodes[7].factor = 2
  lab.edges[2].to = lab.nodes[7].id
  assert.ok(!passes('capstone',lab))
})
test('結業三台平時通過，失去一台就沒有餘裕', () => {
  const lab = structuredClone(capstone)
  const [removed] = lab.nodes.splice(4,1)
  lab.edges = lab.edges.filter(e => e.from !== removed.id && e.to !== removed.id)
  const checks = grade(course.at(-1)!, lab)
  assert.ok(checks.find(c => c.title === '正常運作')?.pass)
  assert.equal(checks.filter(c => c.title.endsWith('停機') && !c.pass).length, 3)
})
