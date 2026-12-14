import { Buffer } from 'node:buffer'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

// The production page has one JS and one CSS entry. Fail rather than quietly
// shipping a file that tries to fetch the app from the local filesystem.
const read = path => readFileSync(resolve('dist', path), 'utf8')
const logo = 'data:image/svg+xml;base64,' + Buffer.from(read('mark.svg')).toString('base64')
const html = read('index.html')
  .replace(/<link rel="stylesheet"[^>]*href="\/([^"]+)"[^>]*>/,
    (_, path) => '<style>' + read(path) + '</style>')
  .replace(/<script type="module"[^>]*src="\/([^"]+)"[^>]*><\/script>/,
    (_, path) => '<script type="module">' + read(path).replace(/<\/script/gi, '<\\/script') + '</script>')
  .replaceAll('/mark.svg', logo)

if (!html.includes('<style>') || !html.includes('<script type="module">') || html.includes('"/assets/')) {
  throw new Error('無法內嵌全部資源，請檢查 Vite 建置格式')
}
writeFileSync('dist/architect-lab.html', html)
