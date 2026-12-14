import { useState } from 'react'
import { ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, CircleDashed, GraduationCap, Lightbulb, RotateCcw, Trophy, Waypoints } from 'lucide-react'
import { course, grade, failover, passedLesson, units, type Check as GradeCheck, type Exercise } from './course'
import type { Frame } from './engine'
import { catalog, fmt, type Kind, type Lab } from './model'
import { Hardware } from './Hardware'
import { Modal, IconButton } from './ui'
import { ShardBoard } from './ShardBoard'
import { download, parseLab } from './storage'
import './tutorial.css'

const prefix = 'lab.tutorial.v1.'
export const answerKey = (lesson: Exercise) => prefix + lesson.id
export function readAnswer(lesson: Exercise) {
  try {
    const raw = localStorage.getItem(answerKey(lesson))
    if (raw) return { ...parseLab(raw), traffic: lesson.initial.traffic }
  } catch { /* 無法使用儲存空間時仍可練習。 */ }
  return lesson.initial
}
export function readProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(prefix + 'passed') ?? '[]')
    if (Array.isArray(saved)) return [...course, failover].filter(item => saved.includes(item.id)).map(item => item.id)
  } catch { /* 舊版或損毀的進度不影響原工作稿。 */ }
  return []
}
export function storeProgress(ids: string[]) {
  localStorage.setItem(prefix + 'passed', JSON.stringify(ids))
}

export function MetricGuide({ frame }: { frame: Frame }) {
  const [sample, capture] = useState<Frame>()
  return <>
    <button className="plain metricGuide" title="讀懂指標" aria-label="讀懂指標" onClick={() => capture(frame)}>
      <BookOpen /><span>讀懂指標</span>
    </button>
    {sample && <Modal title="讀懂指標" close={() => capture(undefined)}>
      <p>以下取自你打開說明時的第 {sample.time} 秒。這一秒送出了 {fmt(sample.input)} 個請求。</p>
      <div className="terms">
        <h3>吞吐量 · {fmt(sample.throughput, 1)} req/s</h3>
        <p>一秒內成功完成的請求數。剛送出但仍在排隊的請求還沒完成。</p>
        <h3>錯誤率 · {fmt(sample.error, 2)}%</h3>
        <p>在已成功或已丟棄的請求中，失敗的比例。這一秒丟棄了 {fmt(sample.dropped, 1)} 個請求，另有 {fmt(sample.backlog)} 件積壓。</p>
        <h3>平均延遲 · {fmt(sample.avg, 1)} ms</h3>
        <p>成功請求平均等了多久。1,000 毫秒（ms）等於 1 秒。</p>
        <h3>P95 延遲 · {fmt(sample.p95, 1)} ms</h3>
        <p>{sample.throughput ? '至少 95% 的成功請求在這段時間內完成。即使平均很快，仍可能有人等很久。' :
          '目前沒有成功請求，所以延遲顯示 0。請先確認服務能回應。'} 先看錯誤率，因為失敗請求不計入延遲。</p>
        <h3>最高負載 · {fmt(sample.peak, 1)}%</h3>
        <p>除了 Client，最忙的元件用掉了多少容量。達到 100% 時，請檢查丟棄量與佇列積壓。</p>
      </div>
      <button className="primary" onClick={() => capture(undefined)}>回到練習</button>
    </Modal>}
  </>
}

type Navigation = {
  completed: string[]
  enter: (index: number) => void
  close: () => void
}

export function Syllabus({ completed, enter, close }: Navigation) {
  const next = course.findIndex(item => !passedLesson(item, completed))
  const count = course.filter(item => passedLesson(item, completed)).length
  return <Modal title="新手教學" close={close}>
    <div className="courseCover">
      <div>
        <h2>從第一個書籤到百萬用戶</h2>
        <p>第一章 · {units.length} 個單元 · {course.length} 課</p>
      </div>
      <Hardware kind="server" tile />
    </div>
    <div className="courseProgress">
      <span>{next === -1 ? '全部通關' : '實作進度'}</span>
      <progress max={course.length} value={count} aria-label="通關進度" />
      <b>{count} / {course.length}</b>
    </div>
    <nav className="unitJump" aria-label="跳至課次">
      {units.map(({ start, name }, i) => {
        const range = String(start + 1).padStart(2, '0') + '–' + String(units[i + 1]?.start ?? course.length).padStart(2, '0')
        return <button key={start} title={name} aria-label={'第 ' + range + ' 課'} onClick={() => {
          const section = document.getElementById('unit-' + start)
          section?.scrollIntoView({ block: 'start' })
          section?.querySelector('button')?.focus({ preventScroll: true })
        }}>{range}</button>
      })}
    </nav>
    <div className="syllabus">
      {units.map(({ name, start, pages }, u) => <section key={name} id={'unit-' + start}>
        <h3>{name}<small>PDF {pages}</small></h3>
        {course.slice(start, units[u + 1]?.start).map((item, offset) => {
          const i = start + offset
          const done = passedLesson(item, completed)
          const partial = item.id === 'balance' && (completed.includes('balance') || completed.includes('failover'))
          return <button key={item.id} onClick={() => enter(i)}
            className={done ? 'passed' : i === next ? 'current' : ''}>
            <span className="lessonNumber">{String(i + 1).padStart(2, '0')}</span>
            {item.id === 'balance' ? '負載平衡與停機備援' : item.title}
            <small>{done ? <Check aria-label="已通過" /> : partial ? '1 / 2' : i === next ? '開始學習' : ''}</small>
            <ChevronRight />
          </button>
        })}
      </section>)}
    </div>
    <p className="courseNote">可自由選課。第 4 課有兩個階段。作答會存在本機，離開教學即可回到原畫布。</p>
  </Modal>
}

function readResponse(key: string) {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (Array.isArray(saved) && saved.length <= 7 && saved.every(Number.isInteger)) return saved as number[]
  } catch { /* 損毀的作答不影響課程。 */ }
  return []
}

const descriptions: Partial<Record<Kind, string>> = {
  client: '用戶端', server: '應用伺服器', sql: '資料庫', lb: '負載平衡器',
  queue: '訊息佇列', worker: '背景程式', cache: '快取', cdn: '內容傳遞網路', storage: '物件儲存', nosql: '非關聯式資料庫'
}

function Explanation({ lesson }: { lesson: Exercise }) {
  return <div className="explanation">
    <h3>{lesson.question}</h3>
    <p>{lesson.theory}</p>
    <p className="worked">{lesson.example}</p>
  </div>
}

type Props = {
  lab: Lab
  index: number
  lesson: Exercise
  switchStage: (second: boolean) => void
  add: (kind: Kind) => void
  reset: () => void
  next: () => void
  complete: () => void
  allDone: boolean
  leave: () => void
}

export function Tutorial({ lab, index, lesson, switchStage, add, reset, next, complete, allDone, leave }: Props) {
  const key = answerKey(lesson) + '.response'
  const [response, setResponse] = useState(() => readResponse(key))
  const [unsaved, warn] = useState(false)
  const [attempt, retry] = useState(0)
  const hotspot = lesson.id === 'hotspot'
  const twoStages = course[index].id === 'balance'
  function change(answer: number[]) {
    setResponse(answer)
    try { localStorage.setItem(key, JSON.stringify(answer)); warn(false) }
    catch { warn(true) }
  }
  function restart() {
    if (lesson.quiz || hotspot) change([])
    retry(n => n + 1)
    reset()
  }
  const [dialog, show] = useState<'theory' | 'hint' | 'result' | null>(() =>
    matchMedia('(max-width: 900px)').matches ? 'theory' : null)
  const [checks, setChecks] = useState<GradeCheck[]>([])
  const passed = checks.length > 0 && checks.every(c => c.pass)
  function submit() {
    const result = grade(lesson, lab, response)
    setChecks(result)
    if (result.every(c => c.pass)) complete()
    show('result')
  }
  const close = () => show(null)
  return <><section className="tutorial" aria-label="課程與實作">
    <div className="tutorialContent">
      <div className="lessonIndex"><GraduationCap />第 {index + 1} 課 / 共 {course.length} 課</div>
      {twoStages && <div className="stages">
        <button aria-pressed={lesson !== failover} onClick={() => { if (lesson === failover) switchStage(false) }}>① 平均分流</button>
        <button aria-pressed={lesson === failover} onClick={() => { if (lesson !== failover) switchStage(true) }}>② 停機備援</button>
      </div>}
      <h2>{lesson.title}</h2>
      <Explanation lesson={lesson} />
      <div className="brief">
        <h3>實作題</h3>
        <p>{lesson.task}</p>
      </div>
      {lesson.quiz && <fieldset className="quiz">
        <legend>{lesson.quiz.prompt}</legend>
        {lesson.quiz.options.map((text, i) => <label key={text}>
          <input type="radio" name={lesson.id} checked={response[0] === i} onChange={() => change([i])} />{text}
        </label>)}
      </fieldset>}
      {unsaved && <p role="alert">本機無法保留作答，仍可交卷。</p>}
      {!!lesson.parts.length && <><p className="partsTitle">拖曳或點選加入。點畫布上的元件可調整設定。</p>
      <div className="parts">
        {lesson.parts.map(k =>
          <button key={k} draggable aria-label={'加入 ' + catalog[k][0]} title={'拖曳或點選加入 ' + catalog[k][0]}
            onDragStart={e => {
              e.dataTransfer.setData('text/plain', k)
              e.dataTransfer.effectAllowed = 'copy'
            }}
            onClick={() => add(k)}>
            <Hardware kind={k} />
            <span>{catalog[k][0]}<small>{descriptions[k]}</small></span>
          </button>)}
      </div>
      <div className="linkTip"><Waypoints /><p>按「連線」後，依序點選起點和終點。點線可刪除。</p></div></>}
    </div>
    <div className="tutorialActions">
      <IconButton title="重做本題" onClick={restart}><RotateCcw /></IconButton>
      <button className="plain reviewTheory" onClick={() => show('theory')}><BookOpen />教學</button>
      <button className="plain" onClick={() => show('hint')}><Lightbulb />提示</button>
      <button className="primary" onClick={submit}>檢查答案<ArrowRight /></button>
    </div>
    {dialog === 'theory' && <Modal title={lesson.title} close={close}>
      <Explanation lesson={lesson} />
      <h3>實作題</h3>
      <p>{lesson.task}</p>
      <p>{hotspot ? '先點帳號，再點分片。再次選取帳號可移動。' :
        lesson.parts.length ? '點選題目下方的元件加入畫布。按「連線」，再依序點選起點和終點。點選元件可調整設定。' :
        '點畫布上的元件調整設定。點連線可刪除，按「連線」可重新接線。'}</p>
      <button className="primary" onClick={close}>開始實作 <ArrowRight /></button>
    </Modal>}
    {dialog === 'hint' && <Modal title="解題提示" close={close}>
      <p>{lesson.hint}</p>
      <details className="solution">
        <summary>查看完整解法</summary>
        <p>{lesson.solution}</p>
      </details>
      <button className="primary" onClick={close}>回到畫布</button>
    </Modal>}
    {dialog === 'result' && <Modal title={passed ? '本題通過' : '檢查結果'} close={close}>
      <div className={'gradeBanner' + (passed ? ' success' : '')}>
        {passed ? <Trophy /> : <CircleDashed />}
        <div><h3>{passed && allDone ? course.length + ' 課全部通關！' : lesson.title}</h3>
          <p>符合 {checks.filter(c => c.pass).length} / {checks.length} 項條件</p>
        </div>
      </div>
      <div className="criteria">
        {checks.map(({ title, pass, detail }, i) => <div key={i}>
          {pass ? <CheckCircle2 className="good" role="img" aria-label="符合" /> : <CircleDashed role="img" aria-label="待調整" />}
          <div><h3>{title}</h3><p>{detail}</p></div>
        </div>)}
      </div>
      {passed && <p className="worked">{lesson.takeaway}</p>}
      {passed && lesson.id === 'capstone' && <button className="outline" onClick={() => download(lab)}>匯出結業架構 JSON</button>}
      <div className="gradeActions">
        {passed ?
          <><button className="plain" onClick={close}>查看作答</button>
            <button className="primary" onClick={allDone ? leave : next}>
              {allDone ? '完成教學' : lesson.id === 'balance' ? '挑戰停機備援' : '下一課'}<ArrowRight />
            </button></> :
          <><button className="plain" onClick={() => show('hint')}><Lightbulb />看提示</button>
            <button className="primary" onClick={close}>繼續作答</button></>}
      </div>
    </Modal>}
  </section>
  {hotspot && <ShardBoard key={attempt} placements={response} change={change} />}
  </>
}
