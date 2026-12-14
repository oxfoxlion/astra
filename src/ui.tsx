import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { clamp } from './model'

export type Panel = 'scenarios' | 'node' | 'edge' | 'chaos' | 'analysis' | 'guide' | 'traffic' | 'files' | 'help' | 'compare' | 'library'
export function IconButton({ title, children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { title: string }) {
  return <button type="button" title={title} aria-label={title} className={'icon ' + className} {...props}>{children}</button>
}
export function Modal({ title, close, children, side = false }: { title: string, close: () => void, children: ReactNode, side?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className={side ? 'sheet' : ''} aria-label={title}
    onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === ref.current) close() }}>
    <div className="dialogInner">
      <div className="modalTitle"><h2>{title}</h2><IconButton title="關閉" onClick={close}><X /></IconButton></div>
      <div className="modalBody">{children}</div>
    </div>
  </dialog>
}

type NumericProps = { label: string, unit?: string, value: number, min?: number, max: number, onChange: (v: number) => void, slider?: number }
export function Numeric({ label, unit, value, min = 0, max, onChange, slider }: NumericProps) {
  const [draft, set] = useState<string>()
  const commit = () => {
    if (draft?.trim() && Number.isFinite(Number(draft))) {
      const next = clamp(Math.round(Number(draft)), min, max)
      if (value !== next) onChange(next)
    }
    set(undefined)
  }
  return <div className="numeric">
    <label>{label}<span className="field"><input type="number" min={min} max={max} aria-label={label}
      value={draft ?? value} onChange={e => set(e.target.value)} onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />{unit}</span></label>
    {slider && <input aria-label={label + '滑桿'} type="range" min={min} max={slider} value={Math.min(value, slider)}
      onChange={e => onChange(Number(e.target.value))} />}
  </div>
}

export function Name({ label, value, change }: { label: string, value: string, change: (v: string) => void }) {
  const [draft, set] = useState<string>()
  return <label className="textLabel">{label}<input type="text" value={draft ?? value} maxLength={36}
    onChange={e => set(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
    onBlur={() => { if (draft?.trim() && draft.trim() !== value) change(draft.trim()); set(undefined) }} /></label>
}
export function Toggle({ label, on, click }: { label: string, on: boolean, click: () => void }) {
  return <button className="toggle" role="switch" aria-checked={on} onClick={click}>
    {label}<i />
  </button>
}
