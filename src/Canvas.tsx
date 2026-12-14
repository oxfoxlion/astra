import { useImperativeHandle, useLayoutEffect, useRef, useState, type PointerEvent, type Ref } from 'react'
import { Hand, MousePointer2, Redo2, Undo2, Minus, Plus, Scan, Waypoints, SlidersHorizontal, Zap, Pause, Play, RotateCcw, ChevronDown, Boxes, PanelLeftOpen } from 'lucide-react'
import { Hardware } from './Hardware'
import { IconButton, type Panel } from './ui'
import { clamp, fmt, kinds, linkId, terminal, type Device, type Lab, type Point, type Kind } from './model'
import type { Frame } from './engine'

type Tool = 'select' | 'pan' | 'connect'
type Props = {
  lab: Lab, frame: Frame, paused: boolean, toggle: () => void, reset: () => void, speed: number, rate: (v: number) => void,
  undo?: () => void, redo?: () => void, open: (panel: Panel, id?: string) => void, add: (kind: Kind, p: Point) => void,
  move: (id: string, p: Point) => void, remove: (id: string) => void, connect: (a: string, b: string) => boolean,
  training: boolean, library: boolean, showLibrary: () => void, ref: Ref<CanvasApi>
}
export type CanvasApi = { center: () => Point, selectTool: (t: Tool, source?: string) => void, fit: () => void }
type Drag = { start: Point, orig: Point, id?: string, port?: boolean }
type View = Point & { zoom: number }
const zero = { x: 0, y: 0 }
const neutral = { ...zero, zoom: 1 }
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const limit = (p: Point) => ({ x: clamp(Math.round(p.x), -10000, 10000), y: clamp(Math.round(p.y), -10000, 10000) })
function clock(s: number) {
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, '0')).join(':')
}
function path(a: Point, b: Point) {
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2
  const controls = Math.abs(a.x - b.x) > Math.abs(a.y - b.y) ? [x, a.y, x, b.y] : [a.x, y, b.x, y]
  return 'M' + a.x + ',' + a.y + ' C' + controls.join(' ') + ' ' + b.x + ' ' + b.y
}

export function Canvas({ lab, frame, paused, toggle, reset, speed, rate, undo, redo, open, add, move, remove, connect, training, library, showLibrary, ref }: Props) {
  const area = useRef<HTMLDivElement>(null)
  const [size, resize] = useState({ width: 0, height: 0 })
  const [view, setView] = useState<View>(neutral)
  const [tool, setTool] = useState<Tool>('select')
  const [source, start] = useState<string>()
  const drag = useRef<Drag | null>(null)
  const [moving, preview] = useState<{ id: string, p: Point }>()
  const [line, draw] = useState<Point>()
  const [hover, highlight] = useState('')
  const [focused, focus] = useState('')
  const initialized = useRef(false)
  const { width: w, height: h } = size
  const portrait = w < 670 && h > w
  // Rotate the view on phones without rewriting saved world coordinates.
  function project(p: Point) {
    return portrait ? { x: .5 * p.x - Math.sqrt(.75) * p.y, y: Math.sqrt(.75) * p.x + .5 * p.y } : p
  }
  function unproject(p: Point) {
    return portrait ? { x: .5 * p.x + Math.sqrt(.75) * p.y, y: -Math.sqrt(.75) * p.x + .5 * p.y } : p
  }
  const base = training ? (portrait ? .66 : Math.min(1.16, w / 820))
    : portrait ? Math.max(.28, Math.min(w / 620, (h - 141) / 970)) : Math.max(.28, Math.min(1.28, w / 1110, (h - 117) / 434))
  const scale = base * view.zoom
  const captionStyle = training && w < 670 && scale < .56 ? {
    transform: 'translateX(-50%) scale(' + Math.min(1.8, .56 / scale) + ')',
    transformOrigin: 'top center'
  } : undefined
  const origin = { x: w / 2 + view.x, y: h / 2 + view.y - (portrait ? 15 : Math.min(34, h * .065)) }
  const world = (p: Point) => ({ x: (p.x - origin.x) / scale, y: (p.y - origin.y) / scale })
  const local = (clientX: number, clientY: number) => {
    const rect = area.current!.getBoundingClientRect()
    return { x: clientX - rect.left, y: clientY - rect.top }
  }
  function zoom(factor: number, p = { x: w / 2, y: h / 2 }) {
    const next = clamp(view.zoom * factor, .01, 4)
    const k = 1 - next / view.zoom
    setView({ x: view.x + (p.x - origin.x) * k, y: view.y + (p.y - origin.y) * k, zoom: next })
  }
  function fit() {
    if (!lab.nodes.length) { setView(neutral); return }
    const pts = lab.nodes.map(project)
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y)
    const l = Math.min(...xs), r = Math.max(...xs), u = Math.min(...ys), b = Math.max(...ys)
    const ratio = Math.min(base, (w - 28) / (r - l + 174), Math.max(60, h - (portrait ? 141 : 117)) / (b - u + (portrait ? 200 : 186)))
    setView({ zoom: Math.max(.005, ratio / base), x: -(l + r) * ratio / 2, y: -(u + b) * ratio / 2 })
  }
  function selectTool(mode: Tool, id?: string) {
    start(id); setTool(mode); draw(undefined)
  }
  useImperativeHandle(ref, () => ({ center: () => limit(unproject(world({ x: w / 2, y: h / 2 }))), selectTool, fit }))
  useLayoutEffect(() => {
    const el = area.current!
    const obs = new ResizeObserver(([entry]) => resize(entry.contentRect))
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  useLayoutEffect(() => {
    const el = area.current!
    function wheel(e: WheelEvent) {
      e.preventDefault()
      zoom(Math.exp(-clamp(e.deltaY, -120, 120) * .002), local(e.clientX, e.clientY))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  })

  useLayoutEffect(() => {
    if (w && h && (!initialized.current || training)) {
      initialized.current = true
      fit()
    }
  }, [w, h, training])

  const position = (n: Device) => project(moving?.id === n.id ? moving.p : n)
  const points = Object.fromEntries(lab.nodes.map(n => [n.id, position(n)]))
  const byId = Object.fromEntries(lab.nodes.map(n => [n.id, n]))
  function choose(id: string) {
    if (tool !== 'connect') { open('node', id); return }
    if (!source) start(id)
    else if (connect(source, id)) selectTool('select')
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !e.isPrimary) return
    const el = e.target as Element
    const id = tool === 'pan' ? undefined : el.closest<HTMLElement>('[data-node]')?.dataset.node
    if (!id && el.closest('[data-edge]') && tool !== 'pan') return
    const port = !!id && !!el.closest('.port')
    if (port) selectTool('connect', id)
    drag.current = { id, port, start: local(e.clientX, e.clientY), orig: id ? points[id] : view }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function update(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary) return
    const d = drag.current, p = local(e.clientX, e.clientY)
    if (source && tool === 'connect') draw(world(p))
    if (!d || dist(d.start, p) < 3) return
    const dx = p.x - d.start.x, dy = p.y - d.start.y
    if (!d.id) setView({ ...view, x: d.orig.x + dx, y: d.orig.y + dy })
    else if (tool === 'select') preview({ id: d.id, p: limit(unproject({ x: d.orig.x + dx / scale, y: d.orig.y + dy / scale })) })
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || !e.isPrimary) return
    drag.current = null
    const click = dist(d.start, local(e.clientX, e.clientY)) < 5
    if (d.port) {
      const dest = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-node]')?.dataset.node
      if (dest && dest !== d.id) choose(dest)
    } else if (d.id && click) choose(d.id)
    else if (d.id && moving) move(d.id, moving.p)
    else if (click && tool === 'connect') selectTool('select')
    preview(undefined)
  }
  const active = lab.nodes.filter(n => n.down).length + lab.edges.filter(e => e.cut).length + Number(lab.traffic.spike) + Number(lab.traffic.surge)
  return <section className="stage" aria-label="架構畫布">
    <div ref={area} className={'plane ' + tool + (paused ? ' paused' : '') + (portrait ? ' portrait' : '')} style={{ backgroundPosition: Math.round(origin.x) + 'px ' + Math.round(origin.y) + 'px' }}
      onPointerDown={down} onPointerMove={update} onPointerUp={end}
      onPointerCancel={() => { drag.current = null; preview(undefined); draw(undefined) }}
      onDragOver={e => e.preventDefault()} onDrop={e => {
        e.preventDefault()
        const kind = e.dataTransfer.getData('text/plain') as Kind
        if (kinds.includes(kind)) add(kind, limit(unproject(world(local(e.clientX, e.clientY)))))
      }}>
      <div className="world" style={{ transform: 'translate(' + origin.x + 'px,' + origin.y + 'px) scale(' + scale + ')' }}>
        <svg className="links" width="1" height="1" overflow="visible">
          {lab.edges.map(e => {
            const id = linkId(e), a = points[e.from], b = points[e.to], d = path(a, b), amount = frame.flows[id] ?? 0
            const failed = e.cut || byId[e.to].down
            const busy = frame.loads[e.to].impact > .001
            const hot = hover === id || focused === e.to || focused === e.from
            const speedBand = amount >= 1000 ? .6 : amount >= 500 ? .9 : amount >= 100 ? 1.25 : 1.8
            return <g key={id} data-edge={id} className={'edge ' + (failed ? 'lost' : busy ? 'busy' : amount ? 'flow' : 'idle') + (hot ? ' hot' : '')}
              onPointerEnter={() => highlight(id)} onPointerLeave={() => highlight('')}
              onClick={() => { if (tool !== 'pan') open('edge', id) }} role="button" aria-label={byId[e.from].name + ' 連到 ' + byId[e.to].name}
              tabIndex={0} onKeyDown={ev => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                  ev.preventDefault()
                  ev.stopPropagation()
                  open('edge', id)
                }
              }}>
              <path className="hitbox" d={d} strokeWidth="22" stroke="transparent" fill="none" />
              <path className="wire" d={d} fill="none" />
              <g className="symbols" style={{ offsetPath: 'path("' + d + '")', offsetDistance: '60%' }}>
                <path d={e.cut ? 'M-5 -5L5 5M5 -5L-5 5' : 'M-4 -5L2 0L-4 5'} fill="none" stroke="currentColor" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round" />
              </g>
              {amount > 0 && <path className="packets" d={d} fill="none" strokeDasharray="6 66" style={{ animationDuration: speedBand / speed + 's' }} />}
            </g>
          })}
          {source && points[source] && line && <path d={path(points[source], line)} className="guideLine" />}
        </svg>
        {lab.nodes.map(n => {
          const p = points[n.id], l = frame.loads[n.id]
          const status = n.down ? 'offline' : l.dropped > .001 ? 'error' : l.util >= .8 || l.backlog ? 'warn' : !l.input ? 'quiet' : ''
          return <div key={n.id} data-node={n.id} className={'node ' + status + (n.id === source ? ' chosen' : '') + (moving?.id === n.id ? ' moving' : '')}
            style={{ left: p.x, top: p.y }} onPointerEnter={() => focus(n.id)} onPointerLeave={() => focus('')}>
            <button className="device" aria-label={n.name}
              title={n.down ? '已停機' : '使用率 ' + fmt(l.util * 100, 1) + '% · 路徑失敗 ' + fmt(l.impact, 1) + ' req/s'} onClick={e => { if (!e.detail) choose(n.id) }}
              onKeyDown={e => {
                if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(n.id) }
                if (e.key.startsWith('Arrow')) {
                  e.preventDefault()
                  move(n.id, limit(unproject({ x: p.x + (e.key === 'ArrowRight' ? 12 : e.key === 'ArrowLeft' ? -12 : 0), y: p.y + (e.key === 'ArrowDown' ? 12 : e.key === 'ArrowUp' ? -12 : 0) })))
                }
              }}>
              <Hardware kind={n.kind} tile />
              <div className="caption" style={captionStyle}>
                <strong>{n.name}</strong>
                <span><b className="light" />{n.down ? '已停機' : status === 'error' ? '丟棄 ' + fmt(l.dropped, 1) + '/s' : l.backlog ? '積壓 ' + fmt(l.backlog) : fmt(l.input) + ' req/s' + (status === 'warn' ? ' !' : '')}</span>
              </div>
            </button>
            {!terminal(n.kind) && tool === 'select' && <button title="拖曳至目標或點選開始連線" aria-label={'從 ' + n.name + ' 連線'} className="port" onClick={e => { if (!e.detail) selectTool('connect', n.id) }}><Plus /></button>}
          </div>
        })}
        {lab.edges.filter(e => linkId(e) === hover).map(e => <span key={hover} className="edgeTip"
          style={{ left: (points[e.to].x + points[e.from].x) / 2, top: (points[e.to].y + points[e.from].y) / 2 }}>
          {e.cut ? '已中斷' : fmt(frame.flows[hover] ?? 0, 1) + ' req/s'}</span>)}
      </div>
    </div>
    {training && !lab.nodes.length && <div className="exerciseEmpty">
      <Boxes /><strong>把元件拖到這裡</strong>
      <span>也可以點選題目中的元件加入</span>
    </div>}
    {!training && !lab.nodes.length && <div className="empty"><Boxes /><h2>從第一個請求開始</h2>
      <p>加入 Client，接著連到 App Server。</p><button className="primary" onClick={() => add('client', { x: -130, y: 0 })}><Plus />加入 Client</button></div>}
    <div className="tools dock">
      {!training && !library && <IconButton title="開啟元件庫" className="openLibrary" onClick={showLibrary}><PanelLeftOpen /></IconButton>}
      {!training && <IconButton title="新增元件" className="mobileAdd" onClick={() => open('library')}><Plus /></IconButton>}
      <IconButton title="選取 (V)" aria-pressed={tool === 'select'} onClick={() => selectTool('select')}><MousePointer2 fill="currentColor" /></IconButton>
      <IconButton title="平移 (H)" aria-pressed={tool === 'pan'} onClick={() => selectTool('pan')}><Hand /></IconButton>
      <IconButton className={training ? 'explicitConnect' : ''} title="連線 (C)" aria-pressed={tool === 'connect'} onClick={() => selectTool('connect')}><Waypoints />{training && '連線'}</IconButton>
      <i className="divider" />
      <IconButton title="復原" disabled={!undo} onClick={undo}><Undo2 /></IconButton>
      <IconButton title="重做" disabled={!redo} onClick={redo}><Redo2 /></IconButton>
    </div>
    {!training && <div className="experiments">
      <button className="outline" onClick={() => open('traffic')} title="流量設定"><SlidersHorizontal /><span>流量設定</span></button>
      <button className={'outline chaosBtn' + (active ? ' alerted' : '')} onClick={() => open('chaos')} title="故障注入"><Zap /><span>故障注入</span>{!!active && <b>{active}</b>}</button>
    </div>}
    {tool === 'connect' && <button className="connectHint" onClick={() => selectTool('select')}>{source ? '選擇下游元件' : '選擇起點與終點'} · 取消</button>}
    <div className={'zoom dock' + (portrait ? ' vertical' : '')}>
      <IconButton title="縮小" onClick={() => zoom(.82)}><Minus /></IconButton>
      <button onClick={() => setView(neutral)} title="回到原點">{Math.round(view.zoom * 100)}%</button>
      <IconButton title="放大" onClick={() => zoom(1.22)}><Plus /></IconButton>
      <i className="divider" />
      <IconButton title="符合畫布 (F)" onClick={fit}><Scan /></IconButton>
    </div>
    <div className="player dock">
      <button className="primary play" onClick={toggle}>{paused ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}{paused ? '繼續' : '暫停'}</button>
      <IconButton title="重置模擬" onClick={reset}><RotateCcw /></IconButton>
      <label className="speed"><select aria-label="模擬速度" value={speed} onChange={e => rate(+e.target.value)}>
        {[.5, 1, 2, 4].map(v => <option key={v} value={v}>{v}×</option>)}</select><ChevronDown /></label>
      <i className="divider" />
      <span className={'clock' + (paused ? ' quiet' : '')} title={paused ? '已暫停' : '模擬中'}><b className="light" />{clock(frame.time)}</span>
    </div>
    <div className="legend"><span><b className="light" />正常</span><span className="warn"><b className="light" />高負載</span><span className="error"><b className="light" />異常</span></div>
  </section>
}
