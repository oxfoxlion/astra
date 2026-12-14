import { useState } from 'react'
import { Activity, ChevronDown, ChevronUp, GitCompareArrows, Camera } from 'lucide-react'
import { fmt } from './model'
import type { Frame } from './engine'
import { IconButton } from './ui'

const series = [
  ['throughput', '吞吐量', 'req/s', '#3264fa', 0],
  ['avg', '平均延遲', 'ms', '#06ab96', 1],
  ['p95', 'P95 延遲', 'ms', '#8956ec', 1],
  ['error', '錯誤率', '%', '#ee5469', 2],
  ['peak', '最高負載', '%', '#eb9617', 1],
  ['backlog', '佇列積壓', '件', '#315ddf', 0],
  ['dropped', '丟棄請求', 'req/s', '#ef5063', 1],
] as const
type Metric = typeof series[number][0]
function Chart({ frames, metric, tint, hover }: { frames: Frame[], metric: Metric, tint: string, hover?: number }) {
  const values = frames.map(f => f[metric])
  const min = Math.min(...values), max = Math.max(...values)
  const x = (i: number) => (60 - values.length + i) * 4
  const y = (i: number) => 38 - 32 * (values[i] - min) / Math.max(max - min, .01)
  const d = values.map((_, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(i)).join('')
  const cursor = hover ?? values.length - 1
  return <svg viewBox="0 0 236 44" preserveAspectRatio="none" aria-hidden>
    <defs><linearGradient id={metric} x1="0" y1="0" x2="0" y2="1">
      <stop stopColor={tint} stopOpacity=".22" /><stop offset="1" stopColor={tint} stopOpacity=".015" />
    </linearGradient></defs>
    <path d={d + ' V44 H' + (60 - values.length) * 4 + 'Z'} fill={'url(#' + metric + ')'} />
    <path d={d} fill="none" stroke={tint} strokeWidth="1.9" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    {hover !== undefined && <line x1={x(cursor)} y1="0" x2={x(cursor)} y2="44" stroke={tint} opacity=".5" />}
    <circle cx={x(cursor)} cy={y(cursor)} r={hover === undefined ? 2.2 : 4} stroke="white" fill={tint} />
  </svg>
}
type Props = { frames: Frame[], baseline?: Frame, record: () => void, compare: () => void, collapsed: boolean, fold: () => void }
export function Metrics({ frames, baseline, record, compare, collapsed, fold }: Props) {
  const [time, set] = useState<number>()
  const hover = time !== undefined && time >= frames[0].time && time <= frames.at(-1)!.time ? time - frames[0].time : undefined
  const f = frames[hover ?? -1] ?? frames.at(-1)!
  return <section className={'metrics' + (collapsed ? ' collapsed' : '')} aria-label="即時指標">
    <div className="metricHeader">
      <h2><Activity />即時指標</h2>
      <span className="window">{hover === undefined ? '最近 ' + frames.length + ' 秒' : '第 ' + f.time + ' 秒'}</span>
      {f.dropped > .001 && <span className="issue">丟棄 {fmt(f.dropped, 1)}/s</span>}
      {f.backlog > .001 && <span className="issue">積壓 {fmt(f.backlog)} 件</span>}
      <span className="spacer" />
      <button className="plain" onClick={baseline ? compare : record}>{baseline ? <GitCompareArrows /> : <Camera />}{baseline ? '比較基準' : '記錄基準'}</button>
      <IconButton title={collapsed ? '展開指標' : '收合指標'} onClick={fold}>{collapsed ? <ChevronUp /> : <ChevronDown />}</IconButton>
    </div>
    {!collapsed && <div className="series" onPointerLeave={() => set(undefined)}>
      {series.slice(0, 5).map(([key, label, unit, tint, digits]) =>
        <div className="metric" key={key} title={label + ' · 依區間最小與最大值縮放'} onPointerMove={e => {
          if (e.pointerType !== 'mouse') return
          const rect = e.currentTarget.querySelector('svg')!.getBoundingClientRect()
          const i = Math.round((e.clientX - rect.left) / rect.width * 59) + frames.length - 60
          set(frames[i]?.time)
        }}>
          <div className="metricName"><i style={{ background: tint }} />{label}</div>
          <div className="value" data-testid={key}>{fmt(f[key], digits)}<small>{unit}</small></div>
          <Chart frames={frames} metric={key} tint={tint} hover={hover} />
        </div>)}
    </div>}
  </section>
}
export function Comparison({ base, now }: { base: Frame, now: Frame }) {
  return <>
    <p>比較兩個時間點。固定流量可排除波動，讓架構差異更明顯。</p>
    <table><thead><tr><th>指標</th><th>基準 {base.time}s</th><th>目前 {now.time}s</th><th>差值</th></tr></thead>
      <tbody>{series.map(([key, label, unit, , digits]) => {
        const delta = now[key] - base[key]
        return <tr key={key}><td>{label} <small>{unit}</small></td>
          <td>{fmt(base[key], digits)}</td><td>{fmt(now[key], digits)}</td>
          <td className={Math.abs(delta) < .5 * 10 ** -digits ? '' : (key === 'throughput' ? delta > 0 : delta < 0) ? 'good' : 'bad'}>{delta > 0 ? '+' : ''}{fmt(delta, digits)}</td></tr>
      })}</tbody>
    </table>
    <p>百分比的差值以百分點表示。延遲僅計入成功請求。</p>
  </>
}
