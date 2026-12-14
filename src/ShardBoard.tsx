import { useState } from 'react'
import { accounts, shardCapacity, shardStats } from './chapterOne'
import { fmt } from './model'
import { Hardware } from './Hardware'

type Props = { placements: number[], change: (answer: number[]) => void }

export function ShardBoard({ placements, change }: Props) {
  const [picked, select] = useState<number>()
  const [over, highlight] = useState<number>()
  const groups = shardStats(placements)
  const dropped = groups.reduce((sum, g) => sum + g.dropped, 0)
  const assigned = groups.reduce((sum, g) => sum + g.users.length, 0)
  function place(index: number, shard: number) {
    if (!accounts[index]) return
    change(accounts.map((_, i) => i === index ? shard : placements[i] ?? -1))
    select(undefined)
    highlight(undefined)
  }
  return <section className="shardBoard" aria-label="分片實驗">
    <div className="shardLab">
      <div className="shardTop">
        <h2>依帳號分配流量</h2>
        <span aria-live="polite">已分配 {assigned} / {accounts.length} · 丟棄 {fmt(dropped)} req/s</span>
      </div>
      <p>拖曳帳號到分片，或先點帳號，再點分片。選取已分配的帳號可以移動它。</p>
      <div className="accounts">
        {accounts.map(({ id, rate }, i) => {
          const target = placements[i] ?? -1
          return <button key={id} draggable aria-pressed={picked === i} aria-label={'帳號 ' + id}
            onClick={() => select(picked === i ? undefined : i)}
            onDragStart={e => { e.dataTransfer.setData('application/x-account', String(i)); select(i) }}
            onDragEnd={() => { select(undefined); highlight(undefined) }}>
            <strong>#{id}</strong><span>{rate} /s</span>
            <small>{target < 0 ? '未分配' : '第 ' + target + ' 片'}</small>
          </button>
        })}
      </div>
      <div className="shards">
        {groups.map(({ shard, users, demand, dropped }) =>
          <button key={shard} aria-label={'第 ' + shard + ' 片'} className={(over === shard ? 'over ' : '') + (dropped ? 'overload' : '')}
            onDragOver={e => { e.preventDefault(); highlight(shard) }}
            onDragLeave={() => highlight(undefined)}
            onDrop={e => {
              e.preventDefault()
              const raw = e.dataTransfer.getData('application/x-account')
              if (raw) place(Number(raw), shard)
            }}
            onClick={() => { if (picked !== undefined) place(picked, shard) }}>
            <span className="shardHead"><Hardware kind="nosql" /><b>第 {shard} 片</b></span>
            <span className="shardLoad">{fmt(demand)} / {shardCapacity} req/s</span>
            <span className="meter"><i style={{ width: Math.min(100, demand / shardCapacity * 100) + '%' }} /></span>
            <span className="assigned">{users.length ? users.map(a => '#' + a.id).join('  ') : '放置帳號'}</span>
            <small>{dropped ? '過載 · 丟棄 ' + fmt(dropped) + ' /s' : '剩餘容量 ' + fmt(shardCapacity - demand) + ' /s'}</small>
          </button>)}
      </div>
    </div>
  </section>
}
