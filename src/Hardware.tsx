import { memo } from 'react'
import type { Kind } from './model'

const paint = {
  blue: ['#98daff', '#468aff', '#2673f2', '#1748c6', '#183886', '#102d72'],
  plum: ['#d3beff', '#9963f9', '#9b69ff', '#6232d5', '#5324bc', '#421b9e'],
  aqua: ['#83f5dc', '#13c29e', '#18c293', '#00866f', '#067665', '#005f53'],
  gold: ['#ffe7a2', '#ffad31', '#ffb334', '#ed6b0b', '#d05000', '#b5410c'],
  ice: ['#ffffff', '#f1f5ff', '#ebf0fa', '#bccbe0', '#afc2dc', '#829abf'],
  ink: ['#6889b9', '#304363', '#354e73', '#162a4a', '#1a3158', '#081c3e'],
  pink: ['#ffc1d3', '#fc7096', '#ff709a', '#ea3866', '#c72458', '#ad1240'],
}
type Color = keyof typeof paint
const fill = (c: Color, i = 0) => 'url(#' + c + i + ')'
const diamond = 'M 5 0 Q 0 -3 5 -6 L 63 -36 Q 70 -40 77 -36 L 135 -6 Q 140 -3 135 0 L 77 30 Q 70 34 63 30 Z'
export function Paints() {
  return <svg aria-hidden className="paints">
    <defs>
      {Object.entries(paint).map(([name, p]) => [0, 1, 2].map(i =>
        <linearGradient key={name + i} id={name + i} x1="0" y1="0" x2={i === 0 ? '.65' : '1'} y2={i === 0 ? '1' : '.2'}>
          <stop stopColor={p[2 * i]} /><stop offset="1" stopColor={p[2 * i + 1]} />
        </linearGradient>))}
      <linearGradient id="cylinder">
        {['#7741d9', '#a67dff', '#8a52f6', '#5d29c6', '#8043f4'].map((color, i) => <stop key={color} offset={i / 4} stopColor={color} />)}
      </linearGradient>
      <radialGradient id="shade"><stop stopColor="#253d7d" stopOpacity=".52" /><stop offset="1" stopColor="#163462" stopOpacity="0" /></radialGradient>
    </defs>
  </svg>
}
function Slab({ y, h, c, s = 1, ports = false }: { y: number, h: number, c: Color, s?: number, ports?: boolean }) {
  return <g transform={'translate(' + (70 - 70 * s) + ' ' + y + ') scale(' + s + ')'}>
    <path d={'M3 -3V' + (h - 3) + 'q0 3 5 5l55 29q4 2 7 2V32L3 -3'} fill={fill(c, 1)} />
    <path d={'M137 -3V' + (h - 3) + 'q0 3 -5 5L77 ' + (h + 31) + 'q-4 2 -7 2H69V32L137 -3'} fill={fill(c, 2)} />
    <path d={diamond} fill={fill(c)} stroke="white" strokeOpacity=".56" strokeWidth="1.4" />
    {ports && <>
      <g transform="matrix(1 .52 0 1 11 6)">
        <rect width="50" height="10" rx="3" fill="#122853" />
        {[0, 1, 2].map(i => <rect key={i} x={4 + i * 5} y="2.5" width="2.5" height="5" rx="1" fill={i === 0 ? '#33ffbf' : '#6999ff'} />)}
        <rect x="25" y="3.8" width="20" height="2.5" rx="1" fill="#06152e" />
      </g>
      <g transform="matrix(1 -.52 0 1 84 26)" fill="#081f55" opacity=".6">
        {Array.from({ length: 10 }, (_, i) => <rect key={i} x={i * 4} width="2.2" height="9" rx="1" />)}
      </g>
    </>}
  </g>
}
const face = 'matrix(1 .51 -1 .51 70 0)'
function Laptop() {
  return <>
    <g transform="translate(0 1)">
      <path d="M17 36Q16 32 21 30L75 4Q80 2 82 7L94 64 31 96Z" fill={fill('ink', 0)} />
      <g transform="matrix(1 -.49 .22 1 16 34)">
        <rect width="63" height="64" rx="4" fill="#142954" />
        <rect x="4" y="4" width="55" height="54" rx="2" fill={fill('blue', 1)} />
        <rect x="10" y="13" width="42" height="33" rx="3" fill="#fff" opacity=".96" />
        <path d="M10 20h42" stroke="#c6d9ff" strokeWidth="2" />
        {[0, 1, 2].map(i => <circle key={i} cx={14 + i * 3} cy="17" r="1" fill="#517bf3" />)}
        <path d="m24 27-6 6 6 6m14-12 6 6-6 6m-5-14-5 16" stroke="#3162ef" fill="none" strokeWidth="2.8" />
      </g>
      <path d="M30 96L94 64l32 15v5l-59 32q-4 2-8 0L30 101Z" fill={fill('ink', 1)} />
      <path d="M30 96L94 64l32 15-63 34Z" fill={fill('ice')} />
      <g transform="matrix(1 -.5 1 .5 37 96)">
        <rect width="54" height="16" rx="2" fill="#6a82a9" />
        {[0, 1, 2, 3].map(i => <path key={i} d={'M2 ' + (2 + i * 4) + 'h51'} stroke="#1b335c" strokeWidth="3" strokeDasharray="4 1" />)}
        <rect x="18" y="18" width="19" height="9" rx="1.5" fill="#bbcde9" />
      </g>
    </g>
  </>
}
function Database({ kind }: { kind: Kind }) {
  const c = kind === 'sql' ? 'plum' : kind === 'nosql' ? 'aqua' : 'blue'
  return <g>
    {[78, 55, 32].map(y => <g key={y} transform={'translate(0 ' + y + ')'}>
      <ellipse cx="70" cy="18" rx="36" ry="17" fill={fill(c, 2)} />
      <path d="M31 0v17a39 17 0 0 0 78 0V0Z" fill={c === 'plum' ? 'url(#cylinder)' : fill(c, 1)} />
      <ellipse cx="70" rx="39" ry="17" fill={fill(c)} stroke="white" strokeOpacity=".62" strokeWidth="1.6" />
      <circle cx="44" cy="21" r="2.1" fill="white" />
      <circle cx="51" cy="24" r="2.1" fill="white" opacity=".5" />
    </g>)}
    <ellipse cx="70" cy="32" rx="30" ry="11" stroke="white" strokeOpacity=".3" fill="none" />
    {kind === 'storage' && <path d="M50 28h40l-4 10H54z" fill="#fff" />}
  </g>
}

function DeviceArt({ kind: k }: { kind: Kind }) {
  if (k === 'client') return <Laptop />
  if (k === 'sql' || k === 'nosql' || k === 'storage') return <Database kind={k} />
  if (k === 'server' || k === 'worker') return <>
    {[78, 56, 34].map(y => <g key={y}>
      <Slab y={y + 4} h={21} c="ink" s={.65} />
      <Slab y={y} h={21} c={k === 'server' ? 'blue' : 'gold'} s={.7} ports />
    </g>)}
    <g transform="translate(0 31)"><g transform={face}>
      <path d="M-14 -12h28v24h-28Z" fill="none" stroke="white" strokeWidth="2" opacity=".6" />
      <rect x="-8" y="-6" width="16" height="12" rx="1" fill="white" opacity=".65" />
    </g></g>
  </>
  if (k === 'dns' || k === 'cdn') return <>
    <Slab c="ink" h={10} y={84} s={.6} />
    <circle cx="70" cy="50" r="39" fill={fill(k === 'dns' ? 'blue' : 'aqua', 1)} />
    <g fill="none" stroke="white" strokeWidth="2.2" opacity=".84" transform="rotate(-24 70 50)">
      <ellipse cx="70" cy="50" rx="20" ry="38" /><path d="M70 12v76M32 50h76M38 31q32 7 64 0M38 69q32-7 64 0" />
    </g>
  </>
  const c = k === 'cache' ? 'aqua' : k === 'gateway' ? 'plum' : k === 'queue' ? 'pink' : 'gold'
  return <>
    <Slab c={c} h={18} y={76} s={.77} ports />
    <Slab c="ink" h={6} y={70} s={.69} />
    <Slab c={c} h={25} y={55} s={.77} ports />
    <g transform="translate(0 53)"><g transform={face} fill="none" stroke="white" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round">
      {k === 'cache' ? <path d="M-2 -23 -19 6h14l-4 18L17 -5H3L11 -23Z" fill="white" strokeWidth="1" /> :
        k === 'queue' ? <path d="M-20 -12v24m10-24v24M0-12v24m10-24v24m10-24v24" /> :
          k === 'gateway' ? <path d="M-16 16v-32h32v32M-23 0H5m-7-8 8 8-8 8" /> :
            <path d="M0 22V-18m-6 6 6-6 6 6M0 14q0-11-10-11h-10m6-7-7 7 7 7M0 14q0-11 10-11h10m-6-7 7 7-7 7" />}
    </g></g>
  </>
}
export const Hardware = memo(function Hardware({ kind, tile = false }: { kind: Kind, tile?: boolean }) {
  return <svg className={tile ? 'hardware tile' : 'hardware'} aria-hidden viewBox={tile ? '0 0 140 140' : '8 0 124 124'}>
    {tile && <>
      <Slab y={92} h={8} c="ice" />
      <ellipse cx="70" cy="91" rx="61" ry="28" fill="url(#shade)" />
    </>}
    <DeviceArt kind={kind} />
  </svg>
})
