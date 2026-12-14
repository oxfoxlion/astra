import { accounts, chapter, shardStats } from './chapterOne.ts'
import { step } from './engine.ts'
import { catalog, createNode, fmt, type Kind, type Lab } from './model.ts'
import { blank } from './scenarios.ts'

export type Exercise = {
  id: string
  title: string
  question: string
  theory: string
  example: string
  task: string
  hint: string
  solution: string
  takeaway: string
  parts: Kind[]
  quiz?: { prompt: string, options: string[], correct: number }
  initial: Lab
}

type Part = [Kind, number, number?, number?]

function board(name: string, rps: number, parts: Part[], links: [number, number][], read = 90): Lab {
  return {
    ...blank, name, traffic: { ...blank.traffic, rps, read, users: 20000 },
    nodes: parts.map(([kind, x, y = 0, capacity], i) => {
      const node = createNode(kind, i, x, y)
      return capacity ? { ...node, capacity } : node
    }),
    edges: links.map(([a, b]) => ({ from: 'n' + a, to: 'n' + b, cut: false }))
  }
}

const burst = board('排隊產生縮圖', 300, [['client', -280], ['worker', 280]], [])
burst.traffic.pattern = 'pulse'

const foundations: Exercise[] = [
  {
    id: 'request', title: '送出第一個請求',
    question: '你按下「開啟書籤」，誰來回應？',
    theory: '瀏覽器是用戶端（Client）。它先透過 DNS 找出網站的 IP 位址，再送出 HTTP 請求。應用伺服器（App Server）收到後執行程式，再把結果傳回去。畫布上的圖塊叫節點，箭頭指向接收請求的一方，回應會自動返回。',
    example: 'req/s 是每秒請求數。每秒送出 100 次，若全部成功，吞吐量就是 100 req/s，錯誤率是 0%。',
    task: '加入 Client 和 App Server，連接兩者，讓伺服器每秒成功回應 100 個請求。',
    hint: '從下方拖曳兩個元件到畫布，或直接點選加入。再按畫布左上角的連線工具，依序點起點和終點。',
    solution: '加入 Client 和 App Server。按「連線」，先點 Client，再點 App Server。看到箭頭朝向伺服器就可以交卷。',
    takeaway: '從用戶端沿著箭頭走一次，就能知道請求由誰處理。下一步是讓服務記住資料。',
    parts: ['client', 'server'], initial: board('第一個請求', 100, [], [])
  },
  {
    id: 'database', title: '記住收藏的網址',
    question: '伺服器重新啟動後，書籤還在嗎？',
    theory: '伺服器的記憶體會隨程式關閉而清空。要長期保存書籤，可以把使用者和網址寫進 SQL 資料庫的表格。SQL 適合關聯查詢，例如檢查誰有權編輯資料夾。只需按 ID 查詢的預覽文件，也能考慮 NoSQL。',
    example: '讀取是查詢已存的書籤，寫入是新增或更新。這題每秒新增 200 筆，全部都要經過伺服器並抵達資料庫。',
    task: '保留原有路徑，加入一個 SQL Database，讓每秒 200 次寫入都到達資料庫。',
    hint: '只看吞吐量可能看不出缺少儲存。把資料庫接到處理收藏動作的元件後面。',
    solution: '從 App Server 連到 SQL Database。保留 Client → App Server，刪除任何從 Client 直接通往資料庫的線。',
    takeaway: '處理請求和保存資料是不同責任。這裡驗證的是寫入路徑，模擬器不會真的保存網址。',
    parts: ['client', 'server', 'sql'],
    initial: board('保存書籤', 200, [['client', -270], ['server', 0]], [[0, 1]], 0)
  },
  {
    id: 'capacity', title: '讀懂容量與瓶頸',
    question: '每秒送出 600 次，為什麼只成功 300 次？',
    theory: '容量是元件每秒能完成的工作量。這題一個請求用一個單位，單機容量只有 300，因此一半請求被丟棄。限制整條路徑處理量的元件就是瓶頸。',
    example: '使用率可以用需求除以容量估算。每秒有 300 個請求、容量 400，使用率就是 75%。留下空間能吸收短暫的流量增加。延遲是等到回應的時間，ms 代表毫秒。',
    task: '只用一台 App Server，調整處理容量，讓 600 req/s 全部成功，使用率不超過 75%。',
    hint: '點選伺服器，在「處理容量」輸入數字，按 Enter 或點欄位外套用。用 600 除以 0.75 算出最低容量。',
    solution: '將 App Server 的處理容量調到至少 800。600 ÷ 800 = 75%。',
    takeaway: '提高單機容量稱為垂直擴充。即使單機夠快，停機時仍然沒有人接手。',
    parts: ['client', 'server'],
    initial: board('單機擴充', 600, [['client', -160], ['server', 160, 0, 300]], [[0, 1]])
  },
  {
    id: 'balance', title: '把工作平分給兩台',
    question: '一台機器的容量已經到頂，還能怎麼做？',
    theory: '增加機器一起處理請求叫水平擴充。負載平衡器（Load Balancer）替每次請求選一台伺服器。兩台接到同一個分流點，就能同時工作。',
    example: '兩台串接時，每一台都得處理同一個請求。兩台並聯時，可以各處理一半。判斷方式是看兩台的箭頭是否來自同一個上游。',
    task: '用一個 Load Balancer 把 1,500 req/s 平分給兩台 App Server。每台容量最多 1,000。',
    hint: '把第二台伺服器放在第一台旁邊。查看每台下方的數字，兩台都應收到 750 req/s。',
    solution: '從 Load Balancer 再拉一條線到第二台 App Server。也可選取第一台並按「新增平行副本」。兩台之間不需連線。',
    takeaway: '兩台一起工作時吞吐量達標。但只剩一台時，1,000 的容量接不住 1,500 個請求。',
    parts: ['client', 'lb', 'server'],
    initial: board('平分流量', 1500, [['client', -280], ['lb', 0], ['server', 280, -110]], [[0, 1], [1, 2]])
  },
  {
    id: 'cache', title: '讓熱門書籤讀得更快',
    question: '同一個熱門網址，為什麼要一直查資料庫？',
    theory: '快取（Cache）會暫存常查的結果。查得到叫命中，可直接回應。查不到就往資料庫找。這個模型裡寫入一律前往資料庫，命中率只作用在讀取。',
    example: '每秒 1,000 次請求中有 900 次讀取、100 次寫入。若讀取命中率為 80%，資料庫仍會收到 900 × 20% + 100 = 280 次。',
    task: '在伺服器與 SQL 之間加入 Cache，讓 1,000 req/s 全部成功，資料庫每秒最多收到 190 次。',
    hint: '先連好快取的兩端，再點選 Cache 調整「快取命中率」。資料庫必須處理 100 次寫入，所以最多只能再接 90 次讀取。',
    solution: '連成 Client → App Server → Cache → SQL Database。把 Cache 命中率調到至少 90%。',
    takeaway: '命中率提高能降低資料庫負擔。可在修改書籤後清除舊快取。存活時間（TTL）太短會增加回源，太長可能讓人看到舊資料。',
    parts: ['client', 'server', 'cache', 'sql'],
    initial: board('熱門書籤', 1000, [['client', -360], ['server', -120, 0, 1500], ['sql', 360]], [[0, 1]])
  },
  {
    id: 'queue', title: '讓縮圖工作排隊',
    question: '大家同時匯入書籤，縮圖一定得馬上完成嗎？',
    theory: '產生縮圖可以交給背景程式（Worker）。訊息佇列（Message Queue）先收下來不及做的工作。等待中的數量叫積壓，超過緩衝上限才會丟棄。',
    example: '前 4 秒每秒湧入 900 件，Worker 每秒只能做 600 件，所以每秒多出 300 件。接著每秒只來 300 件，Worker 就能抽空消化舊工作。',
    task: '在每秒處理 600 件的 Worker 前加入 Message Queue，撐過前 4 秒尖峰。8 秒內完成全部工作，不能丟件。',
    hint: '畫布已有一台 Worker。把佇列放在它前面，保留至少 4 × 300 件的緩衝。交卷時會從第 0 秒重播。',
    solution: '連成 Client → Message Queue → Worker。Worker 容量設為 600，佇列容量至少 600、緩衝上限至少 1,200。',
    takeaway: '排隊用等待時間換取較少丟件。如果長期輸入超過消費能力，再大的佇列也會塞滿。',
    parts: ['client', 'queue', 'worker'], initial: burst
  },
  {
    id: 'failover', title: '一台停機也能運作',
    question: '服務正常時跑得動，故障時也能維持嗎？',
    theory: '備援是在故障時有其他機器能接手。負載平衡器會把請求轉給健康的伺服器，但如果剩下的容量不足，仍會有請求失敗。',
    example: '驗收會先測正常流量，再輪流關掉每一台 App Server。每次只關一台，測試不會改動你的答案。請同時看吞吐量和錯誤率。',
    task: '使用一個 Load Balancer 和最多三台 App Server，每台容量最多 1,000。任一台停機後仍須服務 1,600 req/s。',
    hint: '先問自己，故障後至少要剩下幾台才夠？把答案再加一台，就是需要部署的數量。',
    solution: 'Client 連向一個 Load Balancer，從它分別連到三台 App Server。每台容量 1,000，故障後兩台各接手 800 req/s。',
    takeaway: '你已經驗證了單台伺服器故障。負載平衡器本身仍是單點，下一步可在 URL Shortener 情境探索資料庫和快取故障。',
    parts: ['client', 'lb', 'server'],
    initial: board('備援挑戰', 1600, [['client', -300], ['lb', -60]], [[0, 1]])
  }
]

const [request, database, capacity, balance, cache, queue, failover] = foundations
export { failover }
export const course = [
  request, database, capacity, balance, chapter.replication,
  cache, chapter.cdn, chapter.session, chapter.regions,
  queue, chapter.incident, chapter.sharding, chapter.hotspot, chapter.capstone
]
export const units = [
  { name: '第一個使用者', start: 0, pages: '5–8' },
  { name: '擴充與備援', start: 2, pages: '9–14' },
  { name: '快取、狀態與機房', start: 5, pages: '15–24' },
  { name: '成長與維運', start: 9, pages: '25–32' }
]
export function passedLesson(lesson: Exercise, ids: string[]) {
  return ids.includes(lesson.id) && (lesson.id !== 'balance' || ids.includes(failover.id))
}

export type Check = { title: string, pass: boolean, detail: string }
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6

// 評量只使用題目負載與這次作答的節點和邊，避免播放時間影響結果。
export function grade(exercise: Exercise, answer: Lab, response: number[] = []): Check[] {
  const lab = { ...answer, traffic: exercise.initial.traffic }
  const { nodes, edges } = lab
  const frame = step(lab)
  const checks: Check[] = []
  const check = (title: string, pass: boolean, detail: string) => checks.push({ title, pass, detail })
  const all = (kind: Kind) => nodes.filter(n => n.kind === kind)
  const servers = all('server')
  const from = (kind: Kind) => all(kind)[0]?.id ?? ''
  const linked = (a: string, b: string) => edges.some(e => e.from === a && e.to === b && !e.cut)
  const healthy = nodes.every(n => !n.down) && edges.every(e => !e.cut)

  const original = exercise.initial
  const unchanged = original.nodes.length === nodes.length && original.nodes.every(n => nodes.some(m =>
    m.id === n.id && m.kind === n.kind && m.capacity === n.capacity && m.latency === n.latency &&
    m.hit === n.hit && m.factor === n.factor && m.weighted === n.weighted && m.bypass === n.bypass))
  const wiringIntact = original.edges.length === edges.length && original.edges.every(e => linked(e.from, e.to))

  function chain(...kinds: Kind[]) {
    const missing = kinds.filter(k => !all(k).length)
    const exact = nodes.length === kinds.length && !missing.length
    check('元件種類與數量', exact, missing.length ? '還需要 ' + missing.map(k => catalog[k][0]).join('、') :
      exact ? '每種指定元件各一個。' : '只保留 ' + kinds.map(k => catalog[k][0]).join('、') + ' 各一個。')
    const gap = kinds.findIndex((k, i) => i > 0 && !linked(from(kinds[i - 1]), from(k)))
    const correct = exact && gap < 0 && edges.length === kinds.length - 1 && healthy
    check('請求的方向', correct, !exact ? '先備妥需要的元件。' : gap > 0 ?
      '請接通 ' + catalog[kinds[gap - 1]][0] + ' → ' + catalog[kinds[gap]][0] + '。' :
      correct ? '路徑完整，沒有多餘的分支。' : '請移除額外的連線，確認所有元件都在運作。')
  }

  function success() {
    check('成功處理 ' + fmt(frame.requested) + ' req/s', near(frame.throughput, frame.requested) && frame.dropped === 0,
      '每秒成功 ' + fmt(frame.throughput) + ' 次，丟棄 ' + fmt(frame.dropped) + ' 次。')
  }

  if (exercise.quiz) {
    const quiz = exercise.quiz
    const choice = quiz.options[response[0]]
    check('判讀故障原因', response[0] === quiz.correct, !choice ? '請先選擇一個回答。' :
      response[0] === quiz.correct ? choice : '再想想「' + choice + '」是否符合這個架構。')
  }

  switch (exercise.id) {
    case 'request':
      chain('client', 'server')
      success()
      break
    case 'database':
      chain('client', 'server', 'sql')
      check('每秒寫入 200 筆', near(frame.loads[from('sql')]?.passed ?? 0, 200),
        '資料庫每秒完成 ' + fmt(frame.loads[from('sql')]?.passed ?? 0) + ' 次寫入。只靠伺服器回應不會保存資料。')
      break
    case 'capacity': {
      chain('client', 'server')
      const load = frame.loads[from('server')]
      check('使用率不超過 75%', !!load?.input && load.util <= .75,
        load?.input ? '目前使用率 ' + fmt(load.util * 100, 1) + '%。每秒需求固定為 600，請留出四分之一的容量。' : '先讓流量抵達伺服器。')
      success()
      break
    }
    case 'cache': {
      chain('client', 'server', 'cache', 'sql')
      const sql = frame.loads[from('sql')]?.input ?? 0
      const hits = frame.loads[from('cache')]?.hits ?? 0
      check('降低資料庫流量', (sql >= 100 || near(sql, 100)) && sql <= 190 && hits >= 810,
        '每秒命中 ' + fmt(hits) + ' 次，SQL 收到 ' + fmt(sql) + ' 次。目標是至少命中 810 次讀取。')
      success()
      break
    }
    case 'queue': {
      chain('client', 'queue', 'worker')
      const samples = [frame]
      while (samples.length < 8) samples.push(step(lab, samples.at(-1)))
      const peak = Math.max(...samples.map(s => s.backlog))
      const dropped = samples.reduce((sum, s) => sum + s.dropped, 0)
      const done = samples.reduce((sum, s) => sum + s.throughput, 0)
      check('吸收前 4 秒尖峰', all('worker')[0]?.capacity === 600 && near(peak, 1200) && !dropped,
        '最高積壓 ' + fmt(peak) + ' 件，丟棄 ' + fmt(dropped) + ' 件。固定使用每秒 600 件的 Worker，至少預留 1,200 件空間。')
      check('8 秒後完成全部工作', near(done, 4800) && !samples[7].backlog,
        '共完成 ' + fmt(done) + ' / 4,800 件，還有 ' + fmt(samples[7].backlog) + ' 件排隊。')
      break
    }
    case 'balance':
    case 'failover': {
      const final = exercise.id === 'failover'
      const count = final ? servers.length >= 2 && servers.length <= 3 : servers.length === 2
      const valid = count && nodes.length === servers.length + 2 && all('client').length === 1 && all('lb').length === 1 &&
        servers.every(n => n.capacity <= 1000)
      check('部署條件', valid, '目前有 ' + servers.length + ' 台伺服器。只使用一個 Client、一個 Load Balancer 和' +
        (final ? '兩至三台' : '兩台') + '容量不超過 1,000 的 App Server。')
      const wiring = linked(from('client'), from('lb')) && servers.every(s => linked(from('lb'), s.id))
      check('由同一入口分流', !!servers.length && healthy && wiring && edges.length === servers.length + 1,
        !healthy ? '請先恢復所有連線和伺服器，再由判題系統模擬停機。' : '只讓 Client 連到 Load Balancer，再從它分別連到每台伺服器。')
      success()
      if (!final) {
        check('每台分到 750 req/s', count && servers.every(n => near(frame.loads[n.id].input, 750)),
          servers.length ? '各台每秒收到 ' + servers.map(n => fmt(frame.loads[n.id].input)).join('、') + ' 次。' : '先加入伺服器。')
      } else if (valid && wiring && healthy) {
        for (const server of servers) {
          const result = step({ ...lab, nodes: nodes.map(n => n === server ? { ...n, down: true } : n) })
          check(server.name + ' 停機', near(result.throughput, 1600),
            '其餘機器每秒成功處理 ' + fmt(result.throughput) + ' 次，丟棄 ' + fmt(result.dropped) + ' 次。')
        }
      }
      break
    }
    case 'replication':
    case 'incident': {
      const dbFault = nodes.filter(n => n.down)
      const single = dbFault.length === 1 && dbFault[0].kind === 'sql'
      const reference = step(original)
      check('保留原架構，只停掉一個 SQL', unchanged && wiringIntact && single,
        !unchanged || !wiringIntact ? '請重做本題以恢復原架構與參數。' : single ? dbFault[0].name + ' 已停機。' : '點選一個 SQL，打開「模擬停機」。')
      const replication = exercise.id === 'replication'
      const expected = replication ? reference.input / 2 : reference.loads[from('cache')]?.hits
      check('比較故障前後', single && near(frame.throughput, expected) && (replication || frame.p95 < reference.p95),
        '成功量 ' + fmt(reference.throughput) + ' → ' + fmt(frame.throughput) + ' req/s，錯誤率 ' + fmt(frame.error, 1) +
        '%。P95 ' + fmt(reference.p95, 1) + ' → ' + fmt(frame.p95, 1) + ' ms。')
      break
    }
    case 'cdn': {
      chain('client', 'cdn', 'storage')
      const cdn = all('cdn')[0], storage = all('storage')[0]
      const origin = frame.loads[from('storage')]?.input ?? 0
      check('每秒回源不超過 300 次', storage?.capacity === 500 && storage.factor === 1 && origin <= 300,
        '來源每秒收到 ' + fmt(origin, 1) + ' 次。保留容量 500 與 1 MB 物件大小。')
      success()
      if (cdn) {
        const outage = step({ ...lab, nodes: nodes.map(n => n === cdn ? { ...n, down: true } : n) })
        check('故障時繞過 CDN', cdn.bypass && near(outage.throughput, 500),
          cdn.bypass ? '模擬 CDN 停機時，來源可回應 ' + fmt(outage.throughput) + ' 次，錯誤率 ' + fmt(outage.error) + '%。' :
            '請選取 CDN，開啟「故障時繞過」。')
      }
      break
    }
    case 'regions': {
      const stopped = nodes.filter(n => n.down)
      const outage = stopped.length === 2 && stopped.every(n => n.id === 'n4' || n.id === 'n5')
      check('B 區停機', unchanged && outage, !unchanged ? '請重做本題，保留原本的節點和容量。' :
        outage ? '入口 B 和 App Server B 已停機。' : '請只關閉入口 B 與 App Server B，保持兩群 Client 在線。')
      const ok = edges.length === 4 && linked('n0', 'n1') && linked('n3', 'n1') && linked('n1', 'n2') && linked('n4', 'n5')
      check('兩群使用者都走 A 區入口', ok, ok ? '兩群 Client 都送到入口 A。' : '只替換 Client B 的連線，保留兩區入口到主機的線。')
      success()
      break
    }
    case 'sharding': {
      chain('client', 'server', 'nosql')
      const db = all('nosql')[0]
      const min = Math.ceil(frame.requested / (800 * .75))
      const util = frame.loads[from('nosql')]?.util ?? 0
      check('最低片數且使用率不超過 75%', db?.capacity === 800 && db.factor === min && util <= .75 &&
        servers[0]?.capacity === 4000,
        !db ? '請保留 NoSQL。' : '目前 ' + db.factor + ' 片，負載 ' + fmt(util * 100, 1) + '%。' +
        (db.factor > min ? '試著少用幾片。' : '每片容量固定 800，保留應用主機原容量 4,000。'))
      success()
      break
    }
    case 'hotspot': {
      const placed = accounts.filter((_, i) => Number.isInteger(response[i]) && response[i] >= 0 && response[i] < 4).length
      const groups = shardStats(response)
      check('分配所有帳號', placed === accounts.length, '已分配 ' + placed + ' / ' + accounts.length + ' 個帳號。')
      const incorrect = accounts.filter((a, i) => response[i] !== a.id % 4)
      check('依帳號餘數選片', !incorrect.length, incorrect.length ?
        '再檢查帳號 ' + incorrect.map(a => a.id).join('、') + ' 除以 4 的餘數。' :
        '各片每秒收到 ' + groups.map(g => fmt(g.demand)).join('、') + ' 次。過載導致每秒丟棄 ' +
        fmt(groups.reduce((sum, g) => sum + g.dropped, 0)) + ' 次。')
      break
    }
    case 'session':
    case 'capstone': {
      const final = exercise.id === 'capstone'
      const store = final ? 'sql' : 'nosql'
      const destination = final ? from('cache') : from(store)
      const shape = all('client').length === 1 && all('lb').length === 1 && all(store).length === 1 &&
        nodes.length === servers.length + (final ? 4 : 3) &&
        (final ? servers.length >= 2 && servers.length <= 4 && all('cache').length === 1 : servers.length === 2)
      const wiring = shape && healthy && linked(from('client'), from('lb')) &&
        servers.every(n => linked(from('lb'), n.id) && linked(n.id, destination)) &&
        (!final || linked(destination, from('sql'))) && edges.length === servers.length * 2 + (final ? 2 : 1)
      check('共用路徑', wiring, !healthy ? '先恢復所有元件與連線，交卷時會逐台測試停機。' :
        final ? '一個入口連至二至四台主機。各主機只連向同一個 Cache，最後由 Cache 連 SQL。' :
          '保留一個 Client、一個入口、兩台主機與一個 NoSQL，兩台主機都要連到同一個狀態庫。')
      if (final) {
        const cache = all('cache')[0], sql = all('sql')[0]
        const budget = servers.every(n => n.capacity === 1000) && sql?.capacity === 800 && sql.factor === 2 &&
          cache?.capacity === 5000 && cache.hit <= 90 && all('lb')[0]?.capacity === 6000
        check('容量與預算', budget, '主機容量各 1,000，SQL 容量 800、寫入成本 2。入口與快取維持預設容量，命中率最高 90%。')
        if (wiring && budget) {
          const reads = frame.requested * lab.traffic.read / 100
          const readBudget = sql.capacity * .8 - (frame.requested - reads) * sql.factor
          const minimum = Math.ceil((1 - readBudget / reads) * 100)
          check('最低整數命中率', cache.hit === minimum, cache.hit > minimum ?
            '目前可再降低命中率。從 SQL 的可用容量扣掉寫入成本。' :
            '每秒有 ' + fmt(reads) + ' 次讀取，SQL 最多可承擔 ' + fmt(readBudget) + ' 次。')
        }
      }
      const report = (title: string, result: typeof frame) => {
        check(title, near(result.throughput, frame.requested) && near(result.dropped, 0) && (!final || result.peak <= 80 + 1e-6),
          '成功 ' + fmt(result.throughput) + ' req/s，最高負載 ' + fmt(result.peak, 2) + '%。')
      }
      report('正常運作', frame)
      if (wiring) for (const server of servers) {
        report(server.name + ' 停機', step({ ...lab, nodes: nodes.map(n => n === server ? { ...n, down: true } : n) }))
      }
      break
    }
    default: throw Error('找不到這一課')
  }
  return checks
}

// 給點選加入的學員留出接線空間。拖曳加入時優先使用實際落點。
export function suggestedPosition(lesson: Exercise, kind: Kind, lab: Lab) {
  const original = lesson.initial.nodes.find(n => n.kind === kind)
  if (original && !lab.nodes.some(n => n.kind === kind)) return { x: original.x, y: original.y }
  if (lesson.id === 'request') return { x: kind === 'client' ? -160 : 160, y: 0 }
  if (lesson.id === 'database') return { x: 270, y: 0 }
  if (lesson.id === 'balance') return { x: 280, y: 110 }
  if (lesson.id === 'cache') return { x: 120, y: 0 }
  if (lesson.id === 'capstone') {
    if (kind === 'cache') return { x: 222, y: 0 }
    if (kind === 'server') return { x: 0, y: lab.nodes.filter(n => n.kind === 'server').length === 2 ? -312 : 312 }
  }
  if (lesson.id === 'queue' || lesson.id === 'cdn') return { x: 0, y: 0 }
  if (lesson.id === 'failover') {
    const count = lab.nodes.filter(n => n.kind === 'server').length
    return { x: 240, y: [0, -198, 198][count] ?? 0 }
  }
}
