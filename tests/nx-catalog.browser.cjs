'use strict'

const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { once } = require('node:events')
const { readFileSync } = require('node:fs')
const { createServer } = require('node:http')
const { join } = require('node:path')
const { test } = require('node:test')

const root = join(__dirname, '..')
const source = readFileSync(join(root, '后台/materials.html'), 'utf8')
const html = source.replace(/\/\*NX_PUBLIC_START\*\/[\s\S]*?\/\*NX_PUBLIC_END\*\//, '/*NX_PUBLIC_START*/null/*NX_PUBLIC_END*/')
const shell = readFileSync(join(root, '后台/nx-materials.js'), 'utf8')
const replaceToken = '/*NX_PUBLIC_START*/null/*NX_PUBLIC_END*/'
const kinds = ['onepage', 'pdf', 'video', 'demo']
const cases = Array.from({ length: 27 }, (_, n) => {
  const id = String(n + 1).padStart(2, '0')
  const name = { '01': '医院 AI 一体化', '21': '隔离案例 <b data-injected>演示</b>', '22': '汽车测评 AI' }[id] || '本机测试案例 ' + id
  const industry = id === '01' ? '医疗' : id === '22' ? '汽车' : '测试行业'
  return { id, name, industry, scene: '本机测试场景', assets: kinds.map(kind => ({
    kind, status: 'missing', version: null, effective: null, updated: null, history: []
  })) }
})
Object.assign(cases[0].assets[0], {
  status: 'current', version: 'v1.1', effective: '2026-12-24', updated: '2026-12-22',
  history: [
    { status: 'history', version: 'v0.1', effective: '2026-10-06', updated: null },
    { status: 'source', version: 'v1.0-source', effective: '2026-12-22', updated: '2026-12-22' },
    { status: 'history', version: 'v0.4', effective: '2026-11-12', updated: '2026-11-10' }
  ]
})
Object.assign(cases[0].assets[1], { status: 'withdrawn', version: 'v0.8', effective: '2026-12-17' })
Object.assign(cases[0].assets[2], { status: 'current', updated: '2026-12-09' })

const waitText = (locator, text) => locator.getByText(text, { exact: true }).waitFor()
const cell = (frame, id, kind) => frame.locator(`button[data-case-id="${id}"][data-version-kind="${kind}"]`)

test('production catalog snapshot, sandboxed history, pagination and isolated upload demo', { timeout: 60000 }, async t => {
  const { chromium } = require('playwright')
  assert.equal(html.split(replaceToken).length, 2)
  assert.equal([...html.matchAll(/<style>/g)].length, 1)
  assert.equal([...html.matchAll(/<script>/g)].length, 1)
  const snapshot = JSON.stringify({ asOf: '2026-12-24', cases }).replace(/</g, '\\u003c')
  const filledHtml = html.replace(replaceToken, () => snapshot)
  const opened = []
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    if (url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      return res.end('<!doctype html><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style>'
        + '<main></main><script src="/nx-materials.js"></script>'
        + '<script>const root=document.querySelector("main");root.style.height="100%";'
        + 'const content=document.createElement("div");root.append(content);showMaterialsPanel(root,content,true)</script>')
    }
    if (url.pathname === '/nx-materials.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' })
      return res.end(shell)
    }
    if (url.pathname === '/materials.html') {
      const body = url.searchParams.has('empty') ? html : filledHtml
      const script = /<script>([\s\S]*?)<\/script>/.exec(body)[1]
      const hash = createHash('sha256').update(script).digest('base64')
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`
      })
      return res.end(body)
    }
    opened.push(url.pathname)
    res.writeHead(404)
    res.end()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections() }))
  const origin = 'http://127.0.0.1:' + server.address().port
  const browser = await chromium.launch({ channel: 'chrome' })
  t.after(() => browser.close())
  const errors = []
  async function open(width, path = '/') {
    const page = await browser.newPage({ viewport: { width, height: 850 } })
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(origin + path)
    return { page, frame: page.frameLocator('iframe') }
  }
  const { page, frame } = await open(1366)
  const sandbox = await page.locator('iframe').getAttribute('sandbox')
  assert.match(sandbox, /allow-scripts/)
  assert.doesNotMatch(sandbox, /allow-same-origin/)
  await frame.getByRole('heading', { name: '官网材料清单' }).waitFor()
  await frame.getByText('共 27 个案例', { exact: false }).waitFor()
  await frame.getByText('官网快照 · 2026-12-24', { exact: false }).waitFor()
  const lead = cell(frame, '01', 0)
  assert.deepEqual(await lead.locator('span').allTextContents(), ['2026-12-24', 'v1.1'])
  assert.equal((await lead.locator('xpath=../..').boundingBox()).height, 68)
  assert.deepEqual(await cell(frame, '01', 1).locator('span').allTextContents(), ['2026-12-17', 'v0.8 · 已撤下'])
  assert.deepEqual(await cell(frame, '01', 2).locator('span').allTextContents(), ['生效日待核', '版号待核'])
  assert.deepEqual(await cell(frame, '01', 3).locator('span').allTextContents(), ['—', '空缺'])

  await lead.click({ position: { x: 4, y: 5 } })
  const modal = frame.getByRole('dialog')
  await modal.waitFor()
  const bounds = await modal.boundingBox()
  assert.ok(Math.abs(bounds.x + bounds.width / 2 - 1366 / 2) < 2)
  assert.ok(Math.abs(bounds.y + bounds.height / 2 - 850 / 2) < 2)
  assert.equal(await modal.getByRole('tab').count(), 4)
  assert.deepEqual(await modal.locator('.version-entry strong').allTextContents(), ['v1.1', 'v0.4', 'v0.1', 'v1.0-source'])
  assert.equal(await modal.locator('.version-entry').last().locator('dd').last().textContent(), '未证实上线')
  assert.deepEqual(await modal.locator('.version-entry').first().locator('dd').allTextContents(), ['2026-12-22', '2026-12-24'])
  await page.keyboard.press('ArrowRight')
  assert.equal(await modal.getByRole('tab', { name: 'PDF' }).getAttribute('aria-selected'), 'true')
  await waitText(modal, '撤下日期')
  await page.keyboard.press('End')
  assert.equal(await modal.getByRole('tab', { name: 'Demo' }).getAttribute('aria-selected'), 'true')
  await waitText(modal, '空缺')
  await page.keyboard.press('Escape')
  await modal.waitFor({ state: 'hidden' })
  assert.equal(await lead.evaluate(node => node === document.activeElement), true)

  await frame.getByRole('button', { name: '下一页' }).click()
  assert.equal(await frame.locator('#page-number').textContent(), '2 / 4')
  const secondPage = cell(frame, '09', 1)
  await secondPage.focus()
  await page.keyboard.press('Enter')
  await modal.waitFor()
  await modal.getByRole('button', { name: '关闭' }).click()
  assert.equal(await secondPage.evaluate(node => node === document.activeElement), true)
  assert.equal(await frame.locator('#page-number').textContent(), '2 / 4')

  await frame.getByRole('searchbox').fill('22')
  await waitText(cell(frame, '22', 0), '空缺 · 有截图')
  await waitText(cell(frame, '22', 1), '空缺')
  await frame.getByLabel('按行业筛选').selectOption('汽车')
  await frame.getByLabel('按缺少的材料筛选').selectOption('0')
  await cell(frame, '22', 0).click()
  await waitText(modal, '空缺 · 有截图')
  await page.keyboard.press('Escape')
  assert.equal(await frame.getByRole('searchbox').inputValue(), '22')
  assert.equal(await frame.getByLabel('按行业筛选').inputValue(), '汽车')
  assert.equal(await frame.getByLabel('按缺少的材料筛选').inputValue(), '0')

  await frame.getByRole('button', { name: '重置筛选' }).click()
  await frame.getByRole('searchbox').fill('21')
  assert.equal(await frame.locator('[data-injected]').count(), 0)
  await frame.getByRole('button', { name: /更新演示 · 隔离案例/ }).click()
  await frame.getByRole('heading', { name: '更新案例材料（演示）' }).waitFor()
  assert.equal(await frame.getByRole('button', { name: '填入补传示例' }).count(), 0)
  await frame.getByRole('button', { name: '返回清单' }).click()
  await frame.getByRole('searchbox').fill('01')
  await frame.getByRole('button', { name: '更新演示 · 医院 AI 一体化' }).click()
  await frame.getByRole('button', { name: '填入补传示例' }).click()
  await frame.getByRole('button', { name: '开始整理' }).click()
  await frame.getByRole('button', { name: '预览官网卡片' }).click()
  await frame.getByRole('button', { name: '提交审核' }).click()
  await frame.getByRole('button', { name: '模拟审核通过' }).click()
  await frame.getByRole('button', { name: '返回清单' }).click()
  await frame.getByText('本地演示变更', { exact: true }).waitFor()
  assert.equal(await frame.locator('[data-version-kind]').count(), 0)
  await frame.getByRole('button', { name: /^全部/ }).click()
  assert.deepEqual(await lead.locator('span').allTextContents(), ['2026-12-24', 'v1.1'])
  await frame.getByRole('button', { name: '新建案例（演示）' }).click()
  await frame.getByRole('heading', { name: '上传案例材料（演示）' }).waitFor()
  await frame.getByRole('button', { name: '用示例体验' }).waitFor()

  const mobile = await open(390)
  await mobile.frame.getByRole('heading', { name: '官网材料清单' }).waitFor()
  assert.equal(await mobile.frame.locator('body').evaluate(node => node.scrollWidth <= 390), true)
  await cell(mobile.frame, '01', 0).click()
  const mobileDialog = mobile.frame.getByRole('dialog')
  await mobileDialog.getByRole('tab', { name: '视频' }).click()
  await waitText(mobileDialog, '版号待核')
  assert.ok((await mobileDialog.boundingBox()).width <= 390)
  await mobileDialog.getByRole('button', { name: '关闭' }).click()

  const empty = await open(1000, '/materials.html?empty=1')
  await empty.page.getByRole('heading', { name: '暂无官网版本快照' }).waitFor()
  assert.equal(await empty.page.locator('[data-version-kind]').count(), 0)
  await empty.page.getByRole('button', { name: '新建案例（演示）' }).click()
  await empty.page.getByRole('heading', { name: '上传案例材料（演示）' }).waitFor()
  assert.deepEqual(errors, [])
  assert.deepEqual(opened.filter(path => path !== '/favicon.ico'), [])
})
