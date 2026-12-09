#!/usr/bin/env node
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync, copyFileSync, appendFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { homedir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
const WORK = join(ROOT, '.verify')
const INSTANCE = join(WORK, 'instance.json')
const RUNS = join(WORK, 'runs')
const PW_DIR = join(process.env.XDG_CACHE_HOME ?? join(homedir(), '.cache'), 'matakore-verify')
const PW_VERSION = '1.65.1'
const FAKE_JAN_PREFIX = '49999'
const SYSTEM_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const withCheckDigit = (body) => {
  const sum = [...body].reverse().reduce((a, d, i) => a + Number(d) * (i % 2 === 0 ? 3 : 1), 0)
  return body + ((10 - (sum % 10)) % 10)
}
const die = (msg) => {
  console.error(`verify: ${msg}`)
  process.exit(1)
}
const readInstance = () => (existsSync(INSTANCE) ? JSON.parse(readFileSync(INSTANCE, 'utf8')) : undefined)
const alive = (pid) => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}
const freePort = () =>
  new Promise((res) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => res(port))
    })
  })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const getJson = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(5000) })
  return { status: r.status, body: await r.json().catch(() => undefined) }
}

async function up() {
  const prev = readInstance()
  if (prev && alive(prev.pid)) die(`already up at ${prev.base} (pid ${prev.pid}). Run down first.`)
  mkdirSync(WORK, { recursive: true })

  const created = []
  for (const [file, example] of [
    ['wrangler.jsonc', 'wrangler.example.jsonc'],
    ['.dev.vars', '.dev.vars.example'],
  ]) {
    if (!existsSync(join(ROOT, file))) {
      copyFileSync(join(ROOT, example), join(ROOT, file))
      created.push(file)
    }
  }
  if (!existsSync(join(ROOT, 'node_modules'))) execFileSync('pnpm', ['install', '--frozen-lockfile'], { cwd: ROOT, stdio: 'inherit' })

  const id = new Date().toISOString().replace(/[:.]/g, '-')
  const stateDir = join(WORK, 'state', id)
  execFileSync('pnpm', ['exec', 'wrangler', 'd1', 'migrations', 'apply', 'matakore', '--local', '--persist-to', stateDir], {
    cwd: ROOT,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, CI: '1' },
  })

  const port = await freePort()
  const log = join(WORK, 'vite.log')
  const out = openSync(log, 'w')
  const child = spawn(join(ROOT, 'node_modules/.bin/vite'), ['--port', String(port), '--strictPort', '--host', '127.0.0.1'], {
    cwd: ROOT,
    detached: true,
    stdio: ['ignore', out, out],
    env: { ...process.env, MATAKORE_STATE_DIR: stateDir, BROWSER: 'none' },
  })
  child.unref()
  const base = `http://127.0.0.1:${port}`
  writeFileSync(INSTANCE, JSON.stringify({ pid: child.pid, port, base, stateDir, created, log, head: gitHead() }, null, 2))

  for (let i = 0; i < 120; i++) {
    await sleep(1000)
    if (!alive(child.pid)) die(`vite exited during startup. See ${log}`)
    try {
      const h = await getJson(`${base}/api/health`)
      const page = await fetch(base).then((r) => r.text())
      if (h.status === 200 && h.body?.ok && page.includes('id="root"')) {
        console.log(`up ${base} pid=${child.pid} state=${stateDir}`)
        return
      }
    } catch {}
  }
  die(`not ready after 120s. See ${log}`)
}

const gitHead = () => execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim()

async function doctor() {
  const inst = readInstance()
  const checks = []
  const check = (name, ok, detail) => checks.push({ name, ok, detail })
  check('instance file', !!inst, inst ? INSTANCE : 'run up first')
  if (inst) {
    check('process alive', alive(inst.pid), `pid ${inst.pid}`)
    let listeners = []
    try {
      listeners = execFileSync('lsof', ['-nP', `-iTCP:${inst.port}`, '-sTCP:LISTEN', '-t'], { encoding: 'utf8' }).trim().split('\n')
    } catch {}
    check('port owned by us', listeners.includes(String(inst.pid)), `port ${inst.port} listeners=[${listeners.join(',')}]`)
    check('same commit as launch', inst.head === gitHead(), `launched ${inst.head}, HEAD ${gitHead()} (restart after switching commits)`)
    try {
      const h = await getJson(`${inst.base}/api/health`)
      check('/api/health ok', h.status === 200 && h.body?.ok === true, JSON.stringify(h.body))
    } catch (e) {
      check('/api/health ok', false, String(e))
    }
    try {
      const html = await fetch(inst.base).then((r) => r.text())
      check('PWA served', html.includes('id="root"') && html.includes('matakore'), inst.base)
    } catch (e) {
      check('PWA served', false, String(e))
    }
  }
  for (const c of checks) console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${c.name}: ${c.detail}`)
  if (checks.some((c) => !c.ok)) process.exit(1)
}

async function loadPlaywright() {
  const pkg = join(PW_DIR, 'node_modules/playwright-core/package.json')
  if (!existsSync(pkg) || JSON.parse(readFileSync(pkg, 'utf8')).version !== PW_VERSION) {
    mkdirSync(PW_DIR, { recursive: true })
    console.log(`installing playwright-core@${PW_VERSION} into ${PW_DIR}`)
    execFileSync('npm', ['install', '--prefix', PW_DIR, '--no-audit', '--no-fund', `playwright-core@${PW_VERSION}`], {
      stdio: ['ignore', 'ignore', 'inherit'],
    })
  }
  return createRequire(pkg)('playwright-core')
}

async function launchBrowser(chromium) {
  if (process.env.MATAKORE_CHROME) return chromium.launch({ executablePath: process.env.MATAKORE_CHROME })
  if (existsSync(SYSTEM_CHROME)) return chromium.launch({ executablePath: SYSTEM_CHROME })
  try {
    return await chromium.launch()
  } catch {
    execFileSync('node', [join(PW_DIR, 'node_modules/playwright-core/cli.js'), 'install', 'chromium'], { stdio: 'inherit' })
    return chromium.launch()
  }
}

async function run(journeyPath) {
  if (!journeyPath) die('usage: verify.mjs run <journey.mjs>')
  const inst = readInstance()
  if (!inst || !alive(inst.pid)) die('no running instance. Run up first.')
  const journey = resolve(journeyPath)
  const name = basename(journey).replace(/\.m?js$/, '')
  const dir = join(RUNS, `${new Date().toISOString().replace(/[:.]/g, '-')}-${name}`)
  mkdirSync(dir, { recursive: true })
  const logFile = join(dir, 'run.log')
  const log = (line) => {
    const l = `${new Date().toISOString()} ${line}`
    console.log(l)
    appendFileSync(logFile, l + '\n')
  }

  const { chromium } = await loadPlaywright()
  const browser = await launchBrowser(chromium)
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
  })
  const page = await context.newPage()
  const pageErrors = []
  page.on('console', (m) => appendFileSync(join(dir, 'console.log'), `[${m.type()}] ${m.text()}\n`))
  page.on('pageerror', (e) => {
    pageErrors.push(String(e))
    appendFileSync(join(dir, 'console.log'), `[pageerror] ${e}\n`)
  })
  page.on('dialog', (d) => void d.accept())

  let n = 0
  let jans = 0
  const ctx = {
    page,
    base: inst.base,
    dir,
    log,
    step: async (label, fn) => {
      log(`step: ${label}`)
      return fn()
    },
    shot: async (label) => {
      const file = join(dir, `${String(++n).padStart(2, '0')}-${label}.png`)
      await page.screenshot({ path: file, animations: 'disabled' })
      log(`screenshot ${basename(file)}`)
    },
    aria: async (label) => {
      const file = join(dir, `${String(++n).padStart(2, '0')}-${label}.aria.yml`)
      writeFileSync(file, await page.locator('body').ariaSnapshot())
      log(`aria ${basename(file)}`)
    },
    idb: (table) =>
      page.evaluate(
        (t) =>
          new Promise((res, rej) => {
            const open = indexedDB.open('matakore')
            open.onerror = () => rej(open.error)
            open.onsuccess = () => {
              const req = open.result.transaction(t).objectStore(t).getAll()
              req.onsuccess = () => res(req.result)
              req.onerror = () => rej(req.error)
            }
          }),
        table,
      ),
    api: async (path) => {
      const r = await fetch(inst.base + path)
      return { status: r.status, body: await r.json().catch(() => undefined) }
    },
    save: (file, data) => {
      writeFileSync(join(dir, file), typeof data === 'string' ? data : JSON.stringify(data, null, 2))
      log(`saved ${file}`)
    },
    uniqueJan: () => withCheckDigit(`${FAKE_JAN_PREFIX}${String(Date.now() + jans++).slice(-7)}`),
    assert: (cond, msg) => {
      if (!cond) throw new Error(`assertion failed: ${msg}`)
      log(`ok: ${msg}`)
    },
  }

  log(`journey ${journey} against ${inst.base} (commit ${inst.head})`)
  let failed
  try {
    await page.goto(inst.base)
    await (await import(pathToFileURL(journey).href)).default(ctx)
    if (pageErrors.length) throw new Error(`page errors: ${pageErrors.join(' | ')}`)
  } catch (e) {
    failed = e
    log(`FAIL ${e.stack ?? e}`)
    await page.screenshot({ path: join(dir, 'failure.png') }).catch(() => {})
  } finally {
    await browser.close()
  }
  log(failed ? `RESULT FAIL evidence=${dir}` : `RESULT PASS evidence=${dir}`)
  if (failed) process.exit(1)
}

async function down() {
  const inst = readInstance()
  if (!inst) return console.log('nothing to stop')
  if (alive(inst.pid)) {
    // detached で起動したのでプロセスグループごと止める
    try {
      process.kill(-inst.pid, 'SIGTERM')
    } catch {}
    for (let i = 0; i < 20 && alive(inst.pid); i++) await sleep(250)
    if (alive(inst.pid)) process.kill(-inst.pid, 'SIGKILL')
  }
  for (const f of inst.created) rmSync(join(ROOT, f), { force: true })
  rmSync(inst.stateDir, { recursive: true, force: true })
  rmSync(INSTANCE)
  console.log(`down pid=${inst.pid}; removed ${[...inst.created, inst.stateDir].join(', ') || 'nothing'}; evidence kept in ${RUNS}`)
}

const [cmd, arg] = process.argv.slice(2)
const commands = { up, doctor, run: () => run(arg), down }
if (!commands[cmd]) die('usage: verify.mjs up | doctor | run <journey.mjs> | down')
await commands[cmd]()
