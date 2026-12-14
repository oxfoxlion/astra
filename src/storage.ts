import { schema, topology, type Lab } from './model.ts'
import { lessons } from './scenarios.ts'

export function parseLab(raw: string) {
  if (raw.length > 500000) throw Error('檔案超過 500 KB')
  let data: unknown
  try { data = JSON.parse(raw) } catch { throw Error('JSON 格式錯誤') }
  const result = schema.safeParse(data)
  if (!result.success) throw Error('架構格式或數值無效，請檢查 ' + result.error.issues[0].path.join('.'))
  topology(result.data)
  return result.data
}

export function save(lab: Lab, slot: 'draft' | 'saved') {
  localStorage.setItem('lab.' + slot, JSON.stringify(lab))
}
export function initial() {
  try {
    const raw = localStorage.getItem('lab.draft')
    return { lab: raw ? parseLab(raw) : lessons[0].lab, error: '' }
  } catch {
    return { lab: lessons[0].lab, error: '無法讀取工作稿，已開啟預設情境' }
  }
}
export function download(lab: Lab) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(lab, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = lab.name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
