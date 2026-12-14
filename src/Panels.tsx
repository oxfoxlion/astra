import { memo, useState } from 'react'
import { ChevronDown, Plus, Search, Keyboard, PanelLeftClose, CopyPlus, Trash2, Unplug, Waypoints, Check, Download, Upload, Save, FolderOpen, ArrowRight, RotateCcw, TriangleAlert } from 'lucide-react'
import { analyze } from './analysis'
import { Hardware } from './Hardware'
import { Comparison } from './Metrics'
import { cached, canEnd, catalog, fmt, groups, linkId, terminal, type Device, type Kind, type Lab, type Traffic } from './model'
import { IconButton, Modal, Name, Numeric, Toggle, type Panel } from './ui'
import type { Frame } from './engine'
import { blank, lessons } from './scenarios'
import { download, parseLab } from './storage'

type LibraryProps = { add: (kind: Kind) => void, hide?: () => void, help?: () => void }
export const Library = memo(function Library({ add, hide, help }: LibraryProps) {
  const [search, set] = useState('')
  const queries = groups.map(([name, list]) => ({ name, list: list.filter(k => (catalog[k][0] + k + name).toLowerCase().includes(search.toLowerCase().trim())) })).filter(g => g.list.length)
  return <div className="library">
    {hide && <div className="sideTitle"><h2>元件庫</h2><IconButton title="收合元件庫" onClick={hide}><PanelLeftClose /></IconButton></div>}
    <label className="search"><Search /><input type="search" placeholder="搜尋元件" aria-label="搜尋元件" value={search} onChange={e => set(e.target.value)} /></label>
    <div className="groups">
      {queries.map(({ name, list }) => <details key={name} open>
        <summary>{name}<ChevronDown /></summary>
        {list.map(k => <button key={k} draggable onDragStart={e => { e.dataTransfer.setData('text/plain', k); e.dataTransfer.effectAllowed = 'copy' }}
          onClick={() => add(k)} title={catalog[k][3]}><Hardware kind={k} />{catalog[k][0]}<Plus className="addIcon" /></button>)}
      </details>)}
      {!queries.length && <p>找不到元件，請試試 Cache 或 DNS。</p>}
    </div>
    {help && <button className="help" onClick={help}><Keyboard />操作與快捷鍵</button>}
  </div>
})
type Props = {
  panel: Panel, id: string, close: () => void, open: (panel: Panel, id?: string) => void,
  lab: Lab, frame: Frame, edit: (lab: Lab, merge?: string) => void, load: (lab: Lab) => void,
  add: (kind: Kind) => void, remove: (id: string) => void, replicate: (n: Device) => void,
  begin: (id: string) => void, save: () => void, base?: Frame, record: () => void, clear: () => void
}
const titles: Record<Panel, string> = {
  scenarios: '選擇情境', node: '元件設定', edge: '連線設定', traffic: '流量設定', chaos: '故障注入',
  analysis: '架構分析', files: '架構檔案', guide: '情境指南', help: '操作與快捷鍵', compare: '比較基準', library: '新增元件'
}
function nodeState(n: Device, frame: Frame) {
  const load = frame.loads[n.id]
  return n.down ? '已停機' : load.dropped ? '丟棄 ' + fmt(load.dropped, 1) + '/s' : fmt(load.util * 100, 1) + '%'
}
function Files({ lab, edit, save, load, open }: Props) {
  const [error, fail] = useState('')
  let saved: Lab | undefined
  try {
    const data = localStorage.getItem('lab.saved')
    if (data) saved = parseLab(data)
  } catch { /* A bad snapshot should not block file imports. */ }
  return <>
    <Name label="架構名稱" value={lab.name} change={name => edit({ ...lab, name })} />
    <p>瀏覽器會自動保留工作稿。手動儲存可保留一份獨立快照，並取代上次存檔。</p>
    <div className="rows">
      <button onClick={save}><Save />儲存架構</button>
      <button disabled={!saved} onClick={() => saved && load(saved)}><FolderOpen />{saved ? '載入存檔 · ' + saved.name : '尚無手動存檔'}</button>
      <button onClick={() => download(lab)}><Download />匯出 JSON</button>
      <label><Upload />匯入 JSON<input type="file" accept=".json,application/json" onChange={async e => {
        const file = e.target.files?.[0]
        if (!file) return
        e.target.value = ''
        try {
          if (file.size > 500000) throw Error('檔案超過 500 KB')
          load(parseLab(await file.text()))
        } catch (err) { fail(err instanceof Error ? err.message : '無法讀取檔案') }
      }} /></label>
      <button onClick={() => open('scenarios')}><Plus />開啟情境或空白畫布</button>
      <button onClick={() => open('help')}><Keyboard />操作與快捷鍵</button>
    </div>
    {error && <p className="bad" role="alert">{error}</p>}
  </>
}
function TrafficSettings({ lab, edit, frame }: Props) {
  const t = lab.traffic
  const change = (patch: Partial<Traffic>) => edit({ ...lab, traffic: { ...t, ...patch } }, 'traffic' + Object.keys(patch)[0])
  return <>
    <div className="reading"><small>本秒送出 / 需求</small><strong>{fmt(frame.input)} / {fmt(frame.requested)} req/s</strong></div>
    <Numeric label="每秒請求數" value={t.rps} unit="req/s" max={100000} slider={10000} onChange={rps => change({ rps })} />
    <label className="option">請求分布<select value={t.pattern} onChange={e => change({ pattern: e.target.value as Traffic['pattern'] })}>
      <option value="steady">固定</option><option value="wave">週期波動</option><option value="pulse">脈衝尖峰</option>
    </select></label>
    <p>{{ wave: '依固定波形增減約兩成，可重播相同流量。', steady: '每秒維持設定值，適合控制變因。', pulse: '每 20 秒有 4 秒為三倍流量。' }[t.pattern]}</p>
    <Numeric label="同時使用者" value={t.users} max={1000000} slider={5000} onChange={users => change({ users })} />
    <Numeric label="讀取比例" unit="%" value={t.read} max={100} slider={100} onChange={read => change({ read })} />
    <p>讀取 {t.read}% · 寫入 {100 - t.read}%</p>
    <Numeric label="每段網路延遲" value={t.network} unit="ms" max={2000} slider={200} onChange={network => change({ network })} />
    <p>點選畫布元件可調整處理延遲、容量和快取命中率。設定會立即套用。</p>
  </>
}
function Inspector({ lab, id, edit, frame, remove, replicate, begin, open }: Props) {
  const n = lab.nodes.find(n => n.id === id)
  if (!n) return null
  const change = (patch: Partial<Device>) => edit({ ...lab, nodes: lab.nodes.map(x => x.id === id ? { ...n, ...patch } : x) }, id + Object.keys(patch)[0])
  const l = frame.loads[id]
  const connected = lab.edges.filter(e => e.from === id || e.to === id)
  return <>
    <div className="identity"><Hardware kind={n.kind} /><div><h3>{catalog[n.kind][0]}</h3><p>{catalog[n.kind][3]}</p></div></div>
    <div className="reading"><span>輸入 {fmt(l.input, 1)}/s</span><span>使用率 {fmt(l.util * 100, 1)}%</span>
      <span>丟棄 {fmt(l.dropped, 1)}/s</span><span>路徑失敗 {fmt(l.impact, 1)}/s</span>
      {cached(n.kind) && <span>命中 {fmt(l.hits, 1)}/s</span>}{n.kind === 'queue' && <span>積壓 {fmt(l.backlog)} 件</span>}</div>
    <Name label="元件名稱" value={n.name} change={name => change({ name })} />
    <Numeric label="處理容量" unit="單位/s" min={1} max={1000000} value={n.capacity} onChange={capacity => change({ capacity })} />
    <Numeric label="處理延遲" unit="ms" max={10000} value={n.latency} onChange={latency => change({ latency })} />
    {(cached(n.kind) || n.kind === 'dns') && <Numeric label="快取命中率" unit="%" value={n.hit} slider={100} max={100} onChange={hit => change({ hit })} />}
    {cached(n.kind) && <Toggle label="故障時繞過" on={n.bypass} click={() => change({ bypass: !n.bypass })} />}
    {n.kind === 'lb' && <Toggle label="按容量加權分流" on={n.weighted} click={() => change({ weighted: !n.weighted })} />}
    {n.kind === 'queue' && <Numeric label="緩衝上限" value={n.buffer} max={1000000} onChange={buffer => change({ buffer })} />}
    {n.kind === 'gateway' && <Numeric label="限流值" unit="req/s" value={n.limit} min={1} max={1000000} onChange={limit => change({ limit })} />}
    {terminal(n.kind) && <Numeric label={n.kind === 'sql' ? '寫入成本倍數' : n.kind === 'storage' ? '物件大小 (MB)' : '分片數'} value={n.factor} min={1} max={100} onChange={factor => change({ factor })} />}
    <Toggle label="模擬停機" on={n.down} click={() => change({ down: !n.down })} />
    <div className="btnRow">
      {!terminal(n.kind) && <button className="primary" onClick={() => begin(id)}><Waypoints />連線</button>}
      <button className="outline" onClick={() => replicate(n)}><CopyPlus />新增平行副本</button>
      <IconButton className="bad" title="刪除元件" onClick={() => remove(id)}><Trash2 /></IconButton>
    </div>
    {!!connected.length && <><h3>相鄰連線</h3><div className="rows">{connected.map(e => <button key={linkId(e)} onClick={() => open('edge', linkId(e))}>
      {lab.nodes.find(v => v.id === e.from)?.name}<ArrowRight />{lab.nodes.find(v => v.id === e.to)?.name}{e.cut && <Unplug />}
    </button>)}</div></>}
  </>
}
function Guide({ lab, open }: Props) {
  const lesson = lessons.find(s => s.lab.scenario === lab.scenario)
  if (!lesson) return <><p>這是自訂架構。從 Client 開始連接，選取元件可設定容量和延遲。</p><button className="outline" onClick={() => open('scenarios')}>選擇教學情境</button></>
  const t = lesson.lab.traffic
  return <>
    <h2>{lesson.lab.name}</h2><p>{lesson.background}</p>
    <div className="reading">{fmt(t.rps)} req/s · {fmt(t.users)} 位使用者 · {t.read}% 讀取</div>
    <h3>學習目標</h3><p>{lesson.goal}</p>
    <h3>動手實驗</h3><ol>{lesson.experiments.map(s => <li key={s}>{s}</li>)}</ol>
    <h3>設計取捨</h3><p>{lesson.trade}</p>
    <button className="plain" onClick={() => open('scenarios')}><RotateCcw />重載或切換情境</button>
  </>
}
function Findings({ lab, frame, open }: Props) {
  const notes = analyze(lab, frame)
  return <>
    <div className="reading"><strong>丟棄 {fmt(frame.dropped, 1)}/s</strong><strong>佇列積壓 {fmt(frame.backlog)} 件</strong></div>
    <h3>即時診斷 · {notes.length}</h3>
    {notes.map(({ id, title, body }, i) => <button key={i} className="finding" disabled={!id} onClick={() => open('node', id)}>
      <strong><TriangleAlert />{title}</strong><p>{body}</p></button>)}
    {!notes.length && <p>目前未發現容量警示或使回源完全中斷的單點。仍可透過故障注入檢查部分失敗。</p>}
    <h3>元件負載</h3>
    <div className="rows">{lab.nodes.map(n => <button key={n.id} onClick={() => open('node', n.id)}>
      <Hardware kind={n.kind} />{n.name}<span className="spacer" />{nodeState(n, frame)}</button>)}</div>
  </>
}
function Faults({ lab, edit }: Props) {
  const t = lab.traffic
  return <>
    <p>開啟開關即可注入故障，再按一次即可復原。多種故障可同時發生。</p>
    <Toggle label="流量暴增 ×3" on={t.surge} click={() => edit({ ...lab, traffic: { ...t, surge: !t.surge } })} />
    <Toggle label="每段網路延遲 +150 ms" on={t.spike} click={() => edit({ ...lab, traffic: { ...t, spike: !t.spike } })} />
    <h3>元件停機</h3>
    {!lab.nodes.length && <p>請先新增元件。</p>}
    {lab.nodes.map(n => <Toggle key={n.id} label={n.name} on={n.down} click={() => edit({ ...lab, nodes: lab.nodes.map(x => x === n ? { ...x, down: !x.down } : x) })} />)}
    <h3>網路分區</h3>
    {!lab.edges.length && <p>請先連接兩個元件。</p>}
    {lab.edges.map(e => <Toggle key={linkId(e)} label={lab.nodes.find(n => n.id === e.from)?.name + ' → ' + lab.nodes.find(n => n.id === e.to)?.name}
      on={e.cut} click={() => edit({ ...lab, edges: lab.edges.map(x => x === e ? { ...x, cut: !x.cut } : x) })} />)}
    <button className="outline" onClick={() => edit({ ...lab, nodes: lab.nodes.map(n => ({ ...n, down: false })), edges: lab.edges.map(e => ({ ...e, cut: false })), traffic: { ...t, spike: false, surge: false } })}><RotateCcw />清除全部故障</button>
  </>
}
export function Panels(props: Props) {
  const { panel, id, close, lab, open, load, edit, frame, base, clear, record } = props
  const edge = lab.edges.find(e => linkId(e) === id)
  return <Modal key={panel + id} title={titles[panel]} close={close} side={['node', 'traffic', 'chaos', 'analysis', 'library'].includes(panel)}>
    {panel === 'library' && <Library add={props.add} />}
    {panel === 'scenarios' && <>
      <p>載入初始架構與流量。可用復原返回上一份工作稿。</p>
      <div className="rows scenarios">
        {lessons.map(({ lab: l }) => <button key={l.scenario} onClick={() => load(l)}><Hardware kind={l.nodes[2].kind} />
          <span>{l.name}<small>{fmt(l.traffic.rps)} req/s · {l.traffic.read}% 讀取</small></span>
          {l.scenario === lab.scenario && <Check />}</button>)}
        <button onClick={() => load(blank)}><Plus />空白畫布</button>
        <button onClick={() => open('files')}><FolderOpen />載入存檔或匯入 JSON</button>
      </div>
    </>}
    {panel === 'files' && <Files {...props} />}
    {panel === 'guide' && <Guide {...props} />}
    {panel === 'traffic' && <TrafficSettings {...props} />}
    {panel === 'analysis' && <Findings {...props} />}
    {panel === 'chaos' && <Faults {...props} />}
    {panel === 'node' && <Inspector {...props} />}
    {panel === 'edge' && edge && <>
      <h3>{lab.nodes.find(n => n.id === edge.from)?.name} → {lab.nodes.find(n => n.id === edge.to)?.name}</h3>
      <p>目前流量 {fmt(frame.flows[id] ?? 0, 1)} req/s · 網路延遲 {lab.traffic.network + (lab.traffic.spike ? 150 : 0)} ms</p>
      <Toggle label="中斷連線" on={edge.cut} click={() => edit({ ...lab, edges: lab.edges.map(e => e === edge ? { ...e, cut: !e.cut } : e) })} />
      <button className="outline bad" onClick={() => { edit({ ...lab, edges: lab.edges.filter(e => e !== edge) }); close() }}><Trash2 />刪除連線</button>
    </>}
    {panel === 'compare' && base && <>
      <Comparison base={base} now={frame} />
      <div className="btnRow"><button className="outline" onClick={clear}>清除基準</button><button className="primary" onClick={record}>更新基準</button></div>
    </>}
    {panel === 'help' && <>
      <p>拖入或點選元件加入畫布。選取元件可調整設定，拖動旁邊的 ＋ 至目標即可連線。點選連線可中斷或移除。</p>
      <p>拖動空白區域可平移，用滾輪或縮放按鈕查看細節。選擇連線工具後，依序點選起點與終點。</p>
      {[['V / H / C', '選取 / 平移 / 連線'], ['F / Esc', '符合畫布 / 取消'], ['方向鍵 / Delete', '移動 / 刪除焦點元件'], ['Space', '暫停或繼續'], ['Ctrl / ⌘ + Z', '復原，加 Shift 可重做'], ['Ctrl / ⌘ + S', '儲存架構']].map(([key, label]) => <div className="key" key={key}><kbd>{key}</kbd>{label}</div>)}
      <p>伺服器與 Worker 若沒有下游可直接回應。快取未命中時需要來源。{!lab.nodes.some(n => canEnd(n.kind)) ? '目前缺少服務終點。' : ''}</p>
    </>}
  </Modal>
}
