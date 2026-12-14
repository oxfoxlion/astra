import { useEffect, useRef, useState, useMemo } from 'react'
import { BookOpen, ChartNoAxesCombined, ChevronDown, CloudCheck, Save, Layers3, CloudOff, GraduationCap, LogOut } from 'lucide-react'
import { Canvas, type CanvasApi } from './Canvas'
import { Paints } from './Hardware'
import { Metrics } from './Metrics'
import { Panels, Library } from './Panels'
import { IconButton, type Panel } from './ui'
import { clamp, createNode, MAX_LINKS, MAX_NODES, topology, type Device, type Lab, type Kind, type Point } from './model'
import { start, step, type Frame } from './engine'
import { initial, save } from './storage'
import { course, failover, passedLesson, suggestedPosition } from './course'
import { answerKey, readAnswer, readProgress, storeProgress, Syllabus, Tutorial, MetricGuide } from './Tutorial'

type History = { past: Lab[], future: Lab[], lab: Lab, frames: Frame[] }
const loaded = initial()

function available(lab: Lab, at: Point) {
  for (let r = 0; r < 10; r++) {
    for (let i = 0; i < Math.max(1, 8 * r); i++) {
      const angle = i * Math.PI / (4 * r || 1)
      const x = clamp(Math.round(at.x + Math.cos(angle) * r * 186), -10000, 10000)
      const y = clamp(Math.round(at.y + Math.sin(angle) * r * 190), -10000, 10000)
      if (lab.nodes.every(n => Math.abs(n.x - x) > 155 || Math.abs(n.y - y) > 167)) return { x, y }
    }
  }
  return at
}
function nextId(lab: Lab) {
  let i = 0
  while (lab.nodes.some(n => n.id === 'n' + i)) i++
  return i
}
function unique(lab: Lab, name: string) {
  let i = 2, next = name
  while (lab.nodes.some(n => n.name === next)) next = name.slice(0, 31) + ' ' + i++
  return next
}
export default function App() {
  const [state, set] = useState<History>(() => ({ lab: loaded.lab, past: [], future: [], frames: start(loaded.lab, true) }))
  const { lab, frames, past, future } = state
  const frame = frames.at(-1)!
  const [paused, pause] = useState(false)
  const [speed, rate] = useState(1)
  const [library, show] = useState(true)
  const [collapsed, fold] = useState(() => matchMedia('(max-width:670px) and (max-height:760px), (max-height:490px)').matches)
  const [modal, setModal] = useState<{ panel: Panel, id: string }>()
  const [base, baseline] = useState<Frame>()
  const [toast, message] = useState(loaded.error)
  const [stored, mark] = useState(true)
  const [index, setIndex] = useState(-1)
  const [syllabus, showSyllabus] = useState(false)
  const [completed, setCompleted] = useState(readProgress)
  const [secondStage, setSecondStage] = useState(false)
  const lesson = secondStage ? failover : course[index]
  const hotspot = lesson?.id === 'hotspot'
  const playground = useRef<{ state: History, paused: boolean, collapsed: boolean, speed: number, base?: Frame } | null>(null)
  const canvas = useRef<CanvasApi>(null)
  const group = useRef({ key: '', time: 0 })
  const close = () => { setModal(undefined); group.current.key = '' }
  const open = (panel: Panel, id = '') => setModal({ panel, id })
  const toggle = () => pause(p => !p)
  useEffect(() => {
    if (paused) return
    const timer = setInterval(() => set(s => ({ ...s, frames: [...s.frames.slice(-59), step(s.lab, s.frames.at(-1))] })), 1000 / speed)
    return () => clearInterval(timer)
  }, [paused, speed])
  useEffect(() => {
    try {
      if (lesson) localStorage.setItem(answerKey(lesson), JSON.stringify(lab))
      else save(lab, 'draft')
      mark(true)
    }
    catch { mark(false); message(lesson ? '本機無法保留練習，仍可作答' : '瀏覽器無法儲存，請匯出 JSON') }
  }, [lab, lesson])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => message(''), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  function replace(next: Lab, past: Lab[], future: Lab[], reload = false) {
    set(s => ({
      ...s, lab: next, past: past.slice(-80), future,
      frames: reload ? start(next) : [...s.frames.slice(0, -1), step(next, s.frames.at(-2))]
    }))
  }
  function edit(next: Lab, merge = '', reset = false) {
    const time = performance.now()
    const join = merge && group.current.key === merge && time - group.current.time < 800
    group.current = { key: merge, time }
    replace(next, join ? past : [...past, lab], [], reset)
  }
  function travel(redo = false) {
    const next = redo ? future[0] : past.at(-1)
    if (!next) return
    close()
    canvas.current?.selectTool('select')
    const switched = next.scenario !== lab.scenario
    replace(next, redo ? [...past, lab] : past.slice(0, -1), redo ? future.slice(1) : [lab, ...future], switched)
    if (switched) requestAnimationFrame(() => canvas.current?.fit())
  }
  function load(next: Lab) {
    edit(next, '', true)
    close()
    baseline(undefined)
    canvas.current?.selectTool('select')
    requestAnimationFrame(() => canvas.current?.fit())
    message('已載入 ' + next.name)
  }
  function enter(index: number, second = completed.includes('balance') && !completed.includes('failover')) {
    if (!lesson) playground.current = { state, paused, collapsed, speed, base }
    const backup = course[index].id === 'balance' && second
    const target = backup ? failover : course[index]
    const next = readAnswer(target)
    setSecondStage(backup)
    setIndex(index)
    set({ past: [], future: [], lab: next, frames: start(next) })
    showSyllabus(false)
    close()
    baseline(undefined)
    rate(1)
    pause(target.id === 'hotspot')
    message('')
    fold(matchMedia('(max-width:900px), (max-height:650px)').matches)
  }
  function advance() {
    if (lesson.id === 'balance') return enter(index, true)
    if (secondStage && !completed.includes('balance')) return enter(index, false)
    enter(index + 1 < course.length ? index + 1 : course.findIndex(l => !passedLesson(l, completed)))
  }
  function leave() {
    const original = playground.current
    if (!original) return
    setSecondStage(false)
    setIndex(-1)
    set(original.state)
    pause(original.paused)
    fold(original.collapsed)
    rate(original.speed)
    baseline(original.base)
    playground.current = null
    close()
    message('')
  }
  function complete() {
    if (completed.includes(lesson.id)) return
    const ids = [...completed, lesson.id]
    setCompleted(ids)
    try { storeProgress(ids) }
    catch { message('本機無法保留進度') }
  }
  function commit() {
    if (lesson) {
      message(stored ? '本課已自動儲存' : '本機無法保留練習')
      return
    }
    try { save(lab, 'saved'); message('已儲存 ' + lab.name) }
    catch { message('無法儲存，請改用 JSON 匯出') }
    close()
  }
  function insert(n: Device, copyOf?: string) {
    if (lab.nodes.length >= MAX_NODES) { message('已達 60 個元件上限'); close(); return }
    const extra = lab.edges.filter(e => e.from === copyOf || e.to === copyOf).map(e => ({
      from: e.from === copyOf ? n.id : e.from, to: e.to === copyOf ? n.id : e.to, cut: false
    }))
    if (extra.length + lab.edges.length > MAX_LINKS) { message('已達連線上限'); close(); return }
    edit({ ...lab, nodes: [...lab.nodes, { ...n, name: unique(lab, n.name) }], edges: [...lab.edges, ...extra] })
    canvas.current?.selectTool('select')
    close()
  }
  function add(kind: Kind, p?: Point) {
    const suggested = lesson && suggestedPosition(lesson, kind, lab)
    const at = p ? (lesson ? available(lab, p) : p)
      : available(lab, suggested ?? canvas.current?.center() ?? { x: 0, y: 0 })
    insert(createNode(kind, nextId(lab), at.x, at.y))
    if (!p || at.x !== p.x || at.y !== p.y) requestAnimationFrame(() => canvas.current?.fit())
  }
  function replicate(n: Device) {
    const suggested = lesson && suggestedPosition(lesson, n.kind, lab)
    const position = available(lab, suggested ?? { x: n.x, y: clamp(n.y + 200, -10000, 10000) })
    insert({ ...n, id: 'n' + nextId(lab), down: false, ...position }, n.id)
    requestAnimationFrame(() => canvas.current?.fit())
  }
  function connect(from: string, to: string) {
    if (lab.edges.length >= MAX_LINKS) { message('已達連線上限'); return false }
    const next = { ...lab, edges: [...lab.edges, { from, to, cut: false }] }
    try { topology(next) } catch (e) { message((e as Error).message); return false }
    edit(next)
    if (!lesson || !matchMedia('(max-width: 900px)').matches) message('已建立連線')
    return true
  }
  function remove(id: string) {
    edit({ ...lab, nodes: lab.nodes.filter(n => n.id !== id), edges: lab.edges.filter(e => e.from !== id && e.to !== id) })
    close()
    canvas.current?.selectTool('select')
    message('已刪除元件，可復原')
  }
  function record() { baseline(frame); message('已記錄第 ' + frame.time + ' 秒，調整後可比較基準'); close() }
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if (modal || syllabus || document.querySelector('dialog[open]') || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (hotspot) return
      const key = e.key.toLowerCase()
      if (e.ctrlKey || e.metaKey) {
        if (!['s', 'z', 'y'].includes(key)) return
        e.preventDefault()
        if (key === 's') commit()
        else travel(key === 'y' || e.shiftKey)
        return
      }
      if (key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); toggle() }
      if (key === 'escape' || key === 'v') canvas.current?.selectTool('select')
      if (key === 'h') canvas.current?.selectTool('pan')
      if (key === 'c') canvas.current?.selectTool('connect')
      if (key === 'f') canvas.current?.fit()
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })
  const palette = useMemo(() => (
    <Library add={add} hide={() => show(false)} help={() => open('help')} />
  ), [lab, past])
  return <>
    <Paints />
    <header>
      <h1><img src="/mark.svg" alt="" /><span>Architect Lab</span></h1>
      <i className="divider" />
      {lesson ? <>
        <button className="courseNav" onClick={() => { message(''); showSyllabus(true) }}><GraduationCap />課程目錄<ChevronDown /></button>
        <span className="spacer" />
        {!hotspot && <MetricGuide frame={frame} />}
        <button className="plain" onClick={leave}><LogOut />離開教學</button>
      </> : <>
        <button className="scenario" title="選擇情境" onClick={() => open('scenarios')}><Layers3 /><span>{lab.name}</span><ChevronDown /></button>
        <span className="saved" title={stored ? '工作稿已存於本機' : '本機儲存失敗'}>{stored ? <CloudCheck /> : <CloudOff />}</span>
        <span className="spacer" />
        <button className="courseEntry" aria-label="新手教學" title="新手教學" onClick={() => { message(''); showSyllabus(true) }}>
          <GraduationCap /><span>新手教學</span><small>{course.length} 課</small>
        </button>
        <button className="plain guide" title="情境指南" onClick={() => open('guide')}><BookOpen /><span>情境指南</span></button>
        <div className="split">
          <button title="儲存" onClick={commit}><Save /><span>儲存</span></button>
          <IconButton title="架構檔案" onClick={() => open('files')}><ChevronDown /></IconButton>
        </div>
      </>}
      {!hotspot && <button className="primary analysis" title="架構分析" onClick={() => open('analysis')}><ChartNoAxesCombined /><span>架構分析</span></button>}
    </header>
    <main className={lesson ? 'training' : ''}>
      {lesson ?
        <Tutorial key={lesson.id} {...{ lab, index, lesson, add, complete, leave }}
          allDone={course.every(l => passedLesson(l, completed))}
          switchStage={second => enter(index, second)}
          reset={() => {
            edit(lesson.initial, '', true)
            canvas.current?.selectTool('select')
            requestAnimationFrame(() => canvas.current?.fit())
            baseline(undefined)
            message(hotspot || lesson.quiz ? '已重做本題' : '已重做本題，可復原')
          }}
          next={advance}
        /> : library && <aside>{palette}</aside>}
      {!hotspot && <div className="workbench">
        <Canvas key={lesson?.id ?? index} training={!!lesson} ref={canvas} {...{ lab, frame, paused, toggle, speed, rate, open, add, connect, remove, library }}
          move={(id, p) => edit({ ...lab, nodes: lab.nodes.map(n => n.id === id ? { ...n, ...p } : n) }, 'move' + id)}
          showLibrary={() => show(true)}
          undo={past.length ? () => travel() : undefined} redo={future.length ? () => travel(true) : undefined}
          reset={() => { set(s => ({ ...s, frames: start(s.lab) })); pause(true); message('已重置時間與佇列，保留架構與故障設定') }} />
        <Metrics frames={frames} collapsed={collapsed} fold={() => fold(!collapsed)} baseline={base} record={record} compare={() => open('compare')} />
      </div>}
    </main>
    {syllabus && <Syllabus completed={completed} enter={enter} close={() => showSyllabus(false)} />}
    {modal && <Panels {...modal} {...{ lab, frame, base, open, close, load, edit, add, remove, replicate, record }}
      save={commit} clear={() => { baseline(undefined); close() }} begin={id => { close(); canvas.current?.selectTool('connect', id) }} />}
    {toast && <div className="toast" role="status">{toast}</div>}
  </>
}
