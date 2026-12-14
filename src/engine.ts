import { cached, canEnd, linkId, topology, type Device, type Lab, type Traffic } from './model.ts'

type Batch = { r: number, w: number, ms: number }
export type Load = { input: number, util: number, passed: number, dropped: number, backlog: number, delay: number, hits: number, impact: number }
export type Frame = {
  time: number, requested: number, input: number, throughput: number, avg: number, p95: number, error: number,
  dropped: number, backlog: number, peak: number, loads: Record<string, Load>, flows: Record<string, number>,
  pending: Record<string, Batch>
}
const size = (b: Batch) => b.r + b.w
const count = (list: Batch[]) => list.reduce((n, b) => n + size(b), 0)
const scale = (b: Batch, k: number, delay = 0): Batch => ({ r: b.r * k, w: b.w * k, ms: b.ms + delay })
const mean = (list: Batch[]) => list.reduce((n, b) => n + size(b) * b.ms, 0) / (count(list) || 1)
function combine(list: Batch[]) {
  const r = list.reduce((n, b) => n + b.r, 0)
  return { r, w: list.reduce((n, b) => n + b.w, 0), ms: mean(list) }
}
// Bound the number of latency cohorts at fan-in while preserving their mass and mean.
function compress(list: Batch[]) {
  if (list.length <= 48) return list
  list.sort((a, b) => a.ms - b.ms)
  const groups: Batch[] = []
  const stride = Math.ceil(list.length / 48)
  for (let i = 0; i < list.length; i += stride) groups.push(combine(list.slice(i, i + stride)))
  return groups
}
export function demand(t: Traffic, time: number) {
  const wave = 1 + 0.085 * Math.sin(time * .34) + 0.052 * Math.cos(time * .83) + 0.034 * Math.sin(time * 1.76) + 0.023 * Math.sin(time * 2.72)
  const factor = t.pattern === 'wave' ? wave : t.pattern === 'pulse' && time % 20 < 4 ? 3 : 1
  return Math.round(t.rps * factor * (t.surge ? 3 : 1))
}
export function capacity(n: Device) {
  if (n.kind === 'gateway') return Math.min(n.capacity, n.limit)
  if (n.kind === 'nosql') return n.capacity * n.factor
  if (n.kind === 'storage') return n.capacity / n.factor
  return n.capacity
}
export function step(lab: Lab, prev?: Frame): Frame {
  const { order, byId, outgoing } = topology(lab)
  const t = lab.traffic, time = (prev?.time ?? -1) + 1
  const requested = demand(t, time)
  const clients = order.filter(n => n.kind === 'client')
  const input = clients.length ? Math.min(requested, t.users * 1000 / Math.max(1, prev?.avg ?? 0)) : 0
  const network = t.network + (t.spike ? 150 : 0)
  const inbox = new Map(order.map(n => [n.id, [] as Batch[]]))
  const loads: Frame['loads'] = {}, flows: Frame['flows'] = {}, pending: Frame['pending'] = {}
  const done: Batch[] = []
  let dropped = 0, backlog = 0, peak = 0
  for (const n of order) {
    const { kind, id } = n
    const bypass = n.down && cached(kind) && n.bypass
    const load: Load = { input: 0, util: 0, dropped: 0, passed: 0, backlog: 0, delay: 0, hits: 0, impact: 0 }
    loads[id] = load
    const reject = (num: number) => { load.dropped += num; dropped += num }
    const all = outgoing.get(id)!
    const routes = kind === 'lb' || kind === 'queue' ? all.filter(e => !e.cut && !byId.get(e.to)!.down) : all
    const totalWeight = routes.reduce((s, e) => s + capacity(byId.get(e.to)!), 0)
    let list = compress(inbox.get(id)!)
    if (kind === 'client') {
      const q = input / clients.length
      list = [{ r: q * t.read / 100, w: q * (1 - t.read / 100), ms: 0 }]
    }
    load.input = count(list)
    if (n.down && !bypass) {
      reject(load.input)
      list = []
    }
    const writeCost = kind === 'sql' ? n.factor : 1
    const work = list.reduce((s, b) => s + b.r + b.w * writeCost, 0)
    let limit = capacity(n)
    let demandUnits = work
    if (kind === 'queue') {
      limit = Math.min(limit, routes.length ? Math.min(...routes.map(e => capacity(byId.get(e.to)!))) * routes.length : 0)
      const old = prev?.pending[id]
      demandUnits += old ? size(old) : 0
      const batches = old ? [scale(old, 1, 1000), ...list] : list
      const held: Batch[] = []
      list = []
      let room = n.down ? 0 : limit
      let buffer = n.buffer
      for (const b of batches) {
        const fraction = Math.min(1, room / (size(b) || 1))
        if (fraction > 0) list.push(scale(b, fraction))
        if (fraction < 1) {
          const waiting = size(b) * (1 - fraction)
          const accepted = Math.min(waiting, buffer)
          if (accepted > 0) held.push(scale(b, accepted / size(b)))
          buffer -= accepted
          reject(waiting - accepted)
        }
        room = Math.max(0, room - size(b) * fraction)
      }
      load.backlog = count(held)
      backlog += load.backlog
      if (load.backlog) pending[id] = combine(held)
    } else if (!bypass && work > limit) {
      const fraction = limit / work
      reject(count(list) * (1 - fraction))
      list = list.map(b => scale(b, fraction))
    }
    load.util = bypass || n.down ? 0 : Math.min(1, demandUnits / (limit || 1))
    if (kind !== 'client') peak = Math.max(peak, load.util * 100)
    const service = n.latency * (kind === 'storage' ? n.factor : 1) * (kind === 'dns' ? 1 - n.hit / 100 : 1)
    load.delay = bypass ? 0 : service * (1 + 2 * load.util ** 3)
    load.passed = count(list)
    for (const b of list) {
      const hit = cached(kind) && !bypass ? b.r * n.hit / 100 : 0
      if (hit > 0) {
        done.push({ r: hit, w: 0, ms: b.ms + load.delay })
        load.hits += hit
      }
      const rest = { r: b.r - hit, w: b.w, ms: b.ms + load.delay }
      if (!size(rest)) continue
      if (!routes.length) {
        if (!all.length && canEnd(kind)) {
          if (rest.r) done.push({ ...rest, w: 0 })
          if (rest.w) done.push({ ...rest, r: 0, ms: b.ms + load.delay * writeCost })
        } else reject(size(rest))
        continue
      }
      for (const e of routes) {
        const weight = kind === 'lb' && n.weighted ? capacity(byId.get(e.to)!) / totalWeight : 1 / routes.length
        const part = scale(rest, weight, network)
        if (e.cut) { reject(size(part)); continue }
        const key = linkId(e)
        flows[key] = (flows[key] ?? 0) + size(part)
        inbox.get(e.to)!.push(part)
      }
    }
  }
  // Attribute downstream losses upstream in proportion to each incoming link.
  for (const n of order.reverse()) {
    const load = loads[n.id]
    load.impact = load.dropped
    for (const e of outgoing.get(n.id)!) {
      const child = loads[e.to]
      if (child.input) load.impact += (flows[linkId(e)] ?? 0) * Math.min(1, child.impact / child.input)
    }
  }
  const throughput = count(done)
  let p95 = 0, acc = 0
  for (const b of done.sort((a, b) => a.ms - b.ms)) {
    acc += size(b)
    if (acc >= throughput * .95) { p95 = b.ms; break }
  }
  const error = dropped * 100 / ((throughput + dropped) || 1)
  return { time, requested, input, throughput, avg: mean(done), p95, error, dropped, backlog, peak, loads, flows, pending }
}

export function start(lab: Lab, warm = false) {
  const frames = [step(lab)]
  if (warm) while (frames.length < 60) frames.push(step(lab, frames.at(-1)))
  return frames
}
