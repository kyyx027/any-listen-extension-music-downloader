// 本地端到端验证脚本：在 Node 里模拟 Any Listen 扩展宿主（含 isolate 上下文），
// 加载 dist/ 里的扩展产物与真实的 LX 音源脚本，跑通「导入音源 → 查看状态 → 单曲/ID/批量下载」。
// 用法: node scripts/e2e-test.mjs
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import vm from 'node:vm'

const PROJECT_DIR = path.resolve(import.meta.dirname, '..')
const DIST_DIR = path.join(PROJECT_DIR, 'dist')
const LX_DATA_DIR =
  process.env.LX_SOURCE_DIR ??
  path.join(process.env.APPDATA ?? '', 'any-listen', 'AnyListenDatas', 'extension', 'datas', 'lx-api-source-loader')

const i18n = JSON.parse(await fs.readFile(path.join(DIST_DIR, 'i18n', 'zh-cn.json'), 'utf-8'))
const t = (key, vals) => {
  let msg = i18n[key] ?? key
  if (vals) {
    for (const [k, v] of Object.entries(vals)) msg = msg.replaceAll(`{${k}}`, String(v))
  }
  return msg
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'alx-e2e-'))
const extDataDir = path.join(tmpRoot, 'ext-data')
const storageRoot = path.join(extDataDir, 'storage')
await fs.mkdir(storageRoot, { recursive: true })
console.log('[harness] tmp:', tmpRoot)

// ---------- 配置存储 ----------
const configStore = {
  quality: '320k',
  fileNameFormat: '{name} - {singer}',
  enabledSourceLogout: false,
  enabledScripts: [],
  importedScriptSources: [],
  downloadActionItems: [],
  downloadEntries: [],
}
const configListeners = []
const configuration = {
  async getConfigs(keys) {
    return keys.map((k) => configStore[k])
  },
  async setConfigs(datas) {
    Object.assign(configStore, datas)
    const keys = Object.keys(datas)
    for (const cb of configListeners) cb(keys, datas)
  },
  onConfigChanged(cb) {
    configListeners.push(cb)
    return () => {}
  },
}

// ---------- 存储 ----------
const buildStoragePath = (rel) => {
  const full = path.resolve(storageRoot, rel)
  if (!full.startsWith(path.resolve(storageRoot))) throw new Error('Invalid path')
  return full
}
const storage = {
  async writeFile(rel, content, encoding = 'utf-8') {
    const full = buildStoragePath(rel)
    await fs.mkdir(path.dirname(full), { recursive: true })
    await fs.writeFile(full, encoding === 'base64' ? Buffer.from(content, 'base64') : content)
  },
  async readFile(rel, encoding = 'utf-8') {
    const data = await fs.readFile(buildStoragePath(rel))
    return encoding === 'base64' ? data.toString('base64') : data.toString('utf-8')
  },
  async removeFile(rel) {
    await fs.rm(buildStoragePath(rel), { recursive: true, force: true })
  },
  async listFiles(rel = '') {
    return fs.readdir(buildStoragePath(rel))
  },
}

// ---------- 请求 ----------
const fakeRequest = async (url, options = {}) => {
  const {
    method = 'GET',
    headers = {},
    query,
    json,
    form,
    text,
    binary,
    needRaw = false,
    timeout = 30_000,
  } = options
  let finalUrl = url
  if (query && Object.keys(query).length) {
    const qs = new URLSearchParams(
      Object.entries(query)
        .filter(([, v]) => v != null)
        .map(([k, v]) => [k, String(v)])
    ).toString()
    finalUrl += (finalUrl.includes('?') ? '&' : '?') + qs
  }
  const reqHeaders = {}
  for (const [k, v] of Object.entries(headers)) reqHeaders[k.toLowerCase()] = v
  if (!reqHeaders['user-agent']) {
    reqHeaders['user-agent'] = 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/69.0.3497.100 Safari/537.36'
  }
  let body
  if (form) {
    body = new URLSearchParams(
      Object.entries(form)
        .filter(([, v]) => v != null)
        .map(([k, v]) => [k, String(v)])
    ).toString()
    reqHeaders['content-type'] = 'application/x-www-form-urlencoded'
  } else if (json) {
    body = JSON.stringify(json)
    reqHeaders['content-type'] = 'application/json'
  } else if (text != null) {
    body = text
    reqHeaders['content-type'] = 'text/plain'
  } else if (binary) {
    body = Buffer.from(binary)
  }
  const res = await fetch(finalUrl, {
    method,
    headers: reqHeaders,
    body,
    redirect: 'follow',
    signal: AbortSignal.timeout(timeout),
  })
  const respHeaders = {}
  res.headers.forEach((v, k) => {
    respHeaders[k] = v
  })
  let raw = new Uint8Array()
  let respBody
  if (needRaw) {
    raw = new Uint8Array(await res.arrayBuffer())
  } else {
    const textBody = await res.text()
    respBody = textBody
    if (!reqHeaders['content-type'] || reqHeaders['content-type'].includes('application/json')) {
      try {
        respBody = JSON.parse(textBody)
      } catch {
        // ignore
      }
    }
  }
  return {
    statusCode: res.status,
    headers: respHeaders,
    body: respBody,
    raw,
    history: [res.url || finalUrl],
  }
}

// ---------- 对话与保存 ----------
const ui = {
  dialogs: [],
  onMessage: () => 0,
  onInput: () => undefined,
  onOpen: () => [],
  onSave: () => '',
  onNotify: (message, options) => {
    ui.dialogs.push({ kind: 'notify', message, title: options?.title })
  },
}
const openFiles = new Map()
const saveTargets = new Map()
let targetSeq = 0
const app = {
  async showMessage(message, options = {}) {
    if (options.modal === false) {
      ui.dialogs.push({ kind: 'notify', message, title: options.title })
      return undefined
    }
    ui.dialogs.push({ kind: 'message', message, title: options.title, buttons: (options.buttons ?? []).map((b) => b.text) })
    return ui.onMessage({ message, options })
  },
  async showInputDialog(options = {}) {
    ui.dialogs.push({ kind: 'input', title: options.title })
    return ui.onInput(options)
  },
  async showOpenDialog(options = {}) {
    ui.dialogs.push({ kind: 'open', title: options.title })
    return ui.onOpen(options)
  },
  async showSaveDialog(options = {}) {
    ui.dialogs.push({ kind: 'save', title: options.title, defaultFileName: options.defaultFileName, canSelectFolder: !!options.canSelectFolder })
    return ui.onSave(options)
  },
  async readOpenDialogFile(vpath, format = 'utf-8') {
    const real = openFiles.get(vpath)
    if (!real) throw new Error('Not Allowed to access this file')
    return fs.readFile(real, format === 'base64' ? undefined : 'utf-8')
  },
  async writeSaveDialogFile(vdir, name, content, encoding = 'utf-8') {
    let base = saveTargets.get(vdir)
    // 复刻打了补丁的宿主：展开 ~ 与环境变量后，绝对路径可直接写入（对应 app-patch 对 writeSaveBoxFile 的修改）
    if (!base && typeof vdir === 'string') {
      const expanded = vdir
        .replace(/^~(?=$|[\\/])/, process.env.USERPROFILE || process.env.HOME || '~')
        .replace(/%([^%]+)%/g, (m, k) => process.env[k] || m)
      if (/^(?:[a-zA-Z]:[\\/]|\\\\|\/)/.test(expanded)) base = expanded
    }
    if (!base) throw new Error('Not Allowed to access this dir')
    const target = name ? path.join(base, name) : base
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, encoding === 'base64' ? Buffer.from(content, 'base64') : content)
    return target
  },
}

const logLines = []
const logcat = {
  info: (...args) => logLines.push(['info', args.map(String).join(' ')]),
  debug: (...a) => logLines.push(['debug', a.map(String).join(' ')]),
  warn: (...a) => logLines.push(['warn', a.map(String).join(' ')]),
  error: (...a) => logLines.push(['error', a.map(String).join(' ')]),
}

// ---------- isolate 上下文（复刻 app 的 vm 实现） ----------
const createIsolateContextFactory = () => {
  const MAX = 5
  const contexts = new Map()
  const timeouts = new Map()
  const clearContextTimeouts = (contextId) => {
    const map = timeouts.get(contextId)
    if (!map) return
    for (const [, [type, timer]] of map) {
      if (type === 'timeout') clearTimeout(timer)
      else clearInterval(timer)
    }
    map.clear()
  }
  return {
    async create(onMessage) {
      if (contexts.size >= MAX) throw new Error('Maximum number of isolate contexts reached')
      const id = Math.random().toString(36).slice(2)
      timeouts.set(id, new Map())
      const context = vm.createContext(
        {
          hostObj: {
            onmessage(message) {
              if (typeof message !== 'string') throw new Error('Illegal message type')
              onMessage(JSON.parse(message))
            },
            runTimeout(timerId, type, delay) {
              const contextTimeouts = timeouts.get(id)
              if (type === 'timeout') {
                const timer = setTimeout(() => {
                  contextTimeouts.delete(timerId)
                  try {
                    contexts.get(id)?.contextObj?.tiggerTimeout(timerId, 'timeout')
                  } catch {}
                }, delay)
                contextTimeouts.set(timerId, ['timeout', timer])
              } else {
                const timer = setInterval(() => {
                  try {
                    contexts.get(id)?.contextObj?.tiggerTimeout(timerId, 'interval')
                  } catch {}
                }, delay)
                contextTimeouts.set(timerId, ['interval', timer])
              }
            },
            clearTimeout(timerId) {
              const contextTimeouts = timeouts.get(id)
              const item = contextTimeouts?.get(timerId)
              if (!item) return
              if (item[0] === 'timeout') clearTimeout(item[1])
              else clearInterval(item[1])
              contextTimeouts.delete(timerId)
            },
          },
        },
        { codeGeneration: { strings: false, wasm: false }, name: `isolate-test.${id}.js` }
      )
      vm.runInContext(
        `(() => {
          const hostObj = globalThis.hostObj
          delete globalThis.hostObj
          globalThis.postMessage = (message) => { hostObj.onmessage(JSON.stringify(message)) }
          const timeouts = new Map()
          let handleMessage
          const contextObj = {
            onmessage: (message) => { message = JSON.parse(message); if (handleMessage) { try { handleMessage(message) } catch (e) { console.error(e) } } },
            tiggerTimeout: (id, type) => { const timeout = timeouts.get(id); if (timeout) { if (type == 'timeout') timeouts.delete(id); try { timeout() } catch (e) { console.error(e) } } },
          }
          globalThis.contextObj = contextObj
          globalThis.onmessage = (listener) => { handleMessage = listener; return () => { if (handleMessage === listener) handleMessage = undefined } }
          globalThis.setTimeout = (func, delay = 0) => { const id = Math.random().toString(36).slice(2); timeouts.set(id, func); hostObj.runTimeout(id, 'timeout', delay); return id }
          globalThis.setInterval = (func, delay = 0) => { const id = Math.random().toString(36).slice(2); timeouts.set(id, func); hostObj.runTimeout(id, 'interval', delay); return id }
          globalThis.clearTimeout = (id) => { if (typeof id !== 'string' || !timeouts.has(id)) return; timeouts.delete(id); hostObj.clearTimeout(id) }
          globalThis.clearInterval = globalThis.clearTimeout
        })()`,
        context
      )
      const contextObj = context.contextObj
      vm.runInContext('delete globalThis.contextObj', context)
      contexts.set(id, { context, contextObj })
      return {
        id,
        async sendMessage(message) {
          if (!contexts.has(id)) throw new Error('Isolate context is destroyed')
          contexts.get(id).contextObj.onmessage(JSON.stringify(message))
        },
        async run(code) {
          if (!contexts.has(id)) throw new Error('Isolate context is destroyed')
          vm.runInContext(code, contexts.get(id).context, { timeout: 10_000 })
        },
        async runFile(filePath) {
          if (!contexts.has(id)) throw new Error('Isolate context is destroyed')
          let localPath = filePath
          if (filePath.startsWith('@root/')) localPath = path.join(DIST_DIR, filePath.slice('@root/'.length))
          else if (filePath.startsWith('@storage/')) localPath = path.join(storageRoot, filePath.slice('@storage/'.length))
          else localPath = path.join(storageRoot, filePath)
          const code = await fs.readFile(localPath, 'utf-8')
          vm.runInContext(code, contexts.get(id).context, { timeout: 10_000 })
        },
        async destroy() {
          contexts.delete(id)
          clearContextTimeouts(id)
        },
      }
    },
  }
}
const isolateFactory = createIsolateContextFactory()

// ---------- 组装假 API ----------
const commandHandlers = new Map()
const api = {
  env: { locale: 'zh-cn' },
  app,
  logcat,
  storage,
  configuration,
  constants: { storageDir: '@storage', extensionDir: '@root' },
  request: fakeRequest,
  t,
  utils: {
    dataConverter: async (input, toEncoding = 'base64') => {
      if (typeof input === 'string') {
        const buf = Buffer.from(input, 'utf-8')
        return toEncoding === 'hex' ? buf.toString('hex') : buf.toString('base64')
      }
      const buf = Buffer.from(input.buffer ?? input, input.byteOffset ?? 0, input.byteLength ?? input.length)
      if (toEncoding === 'hex') return buf.toString('hex')
      if (toEncoding === 'utf-8') return buf.toString('utf-8')
      return buf.toString('base64')
    },
    crypto: {
      md5: async (str) => crypto.createHash('md5').update(str).digest('hex'),
    },
    createIsolateContext: (onMessage) => isolateFactory.create(onMessage),
  },
  command: {
    async registerCommand(name, handler) {
      commandHandlers.set(name, handler)
      return async () => commandHandlers.delete(name)
    },
    async executeCommand(fullCommand, ...args) {
      const name = fullCommand.includes(':') ? fullCommand.slice(fullCommand.indexOf(':') + 1) : fullCommand
      const handler = commandHandlers.get(name)
      if (!handler) throw new Error(`Command ${fullCommand} not found`)
      return handler(...args)
    },
    async getCommands() {
      return [...commandHandlers.keys()]
    },
  },
}

const extContext = vm.createContext({
  require: (name) => {
    if (name !== 'any-listen') throw new Error(`Can't find the module: ${name}`)
    return api
  },
  console: {
    log: (...a) => logcat.info(...a),
    info: (...a) => logcat.info(...a),
    warn: (...a) => logcat.warn(...a),
    error: (...a) => logcat.error(...a),
    debug: (...a) => logcat.debug(...a),
  },
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  Promise,
})

const mainCode = await fs.readFile(path.join(DIST_DIR, 'main.js'), 'utf-8')
vm.runInContext(mainCode, extContext, { filename: 'main.js' })
await sleep(100)
assert.deepEqual(
  [...commandHandlers.keys()].sort(),
  ['addLocalSource', 'addRemoteSource', 'cancelDownload', 'downloadMusic', 'downloadProgress', 'downloadSong', 'downloadSongs', 'testSources']
)
console.log('[harness] extension loaded, commands:', [...commandHandlers.keys()].join(', '))

// ---------- 读取用户已有的 LX 音源 ----------
const lxConfig = JSON.parse(await fs.readFile(path.join(LX_DATA_DIR, 'configuration.json'), 'utf-8'))
const lxEnabledIds = lxConfig.enabledScripts ?? []
const lxInfos = lxConfig.importedScriptSources ?? []
console.log(
  '[harness] lx-loader enabled scripts:',
  lxEnabledIds.map((id) => lxInfos.find((i) => i.id === id)?.name ?? id).join(', ')
)
assert.ok(lxEnabledIds.length, 'no enabled LX scripts found in lx-api-source-loader')

// 1) 通过 addLocalSource 一次性多选导入音源（读取用户 lx-api-source-loader 里的脚本文件，只读）
const selectAllPaths = []
for (const id of lxEnabledIds) {
  const realFile = path.join(LX_DATA_DIR, 'storage', 'scripts', id)
  await fs.access(realFile)
  openFiles.set(`content://${id}`, realFile)
  selectAllPaths.push(`content://${id}`)
}
let openDialogOpts = null
ui.onOpen = (options) => {
  openDialogOpts = options
  return selectAllPaths
}
await api.command.executeCommand('music-downloader:addLocalSource', [])
await sleep(30)
assert.equal(openDialogOpts.canSelectMany, true, 'local source dialog should allow selecting multiple files')
assert.equal(configStore.importedScriptSources.length, lxEnabledIds.length)
assert.equal(typeof configStore.lastSourceDir, 'string', 'last source dir should be remembered')
// 再次打开时应把上次目录传给 defaultPath
openDialogOpts = null
ui.onOpen = (options) => {
  openDialogOpts = options
  return []
}
await api.command.executeCommand('music-downloader:addLocalSource', [])
assert.equal(openDialogOpts.defaultPath, configStore.lastSourceDir, 'should pass last source dir as defaultPath')
console.log('[harness] imported sources:', configStore.importedScriptSources.map((s) => `${s.name}(${s.id.slice(0, 6)})`).join(', '))

// 2) 勾选启用（模拟设置页）
await configuration.setConfigs({ enabledScripts: lxEnabledIds })
await sleep(50)

// 3) 查看音源状态（触发 isolate 加载）
let lastModal = null
ui.onMessage = ({ message, options }) => {
  lastModal = { message, title: options.title, buttons: (options.buttons ?? []).map((b) => b.text) }
  return 0
}
let t0 = Date.now()
await api.command.executeCommand('music-downloader:testSources', [])
console.log(`[harness] testSources(${Date.now() - t0}ms):\n${lastModal.message}`)
assert.ok(lastModal && lastModal.message.includes('wy('), 'enabled sources should expose wy')
assert.ok(lastModal.message.includes('可用'), 'testSources should report health check results')
assert.ok(
  configStore.importedScriptSources.every((s) => s.health === 'ok' || s.health === 'bad'),
  'testSources should mark source health on imported scripts'
)
console.log('[harness] source health:', configStore.importedScriptSources.map((s) => `${s.name}=${s.health}${s.healthError ? `(${s.healthError})` : ''}`).join(', '))
console.log('[log] errors during load:', logLines.filter((l) => l[0] === 'error').length)

// 4) 单曲下载（关键词搜索 → 选第 1 首 → 另存为）
const dlDir = path.join(tmpRoot, 'downloads')
await fs.mkdir(dlDir, { recursive: true })
const dlFile1 = path.join(dlDir, 'single-320k.mp3')
ui.dialogs.length = 0
ui.onInput = () => '晴天'
ui.onSave = () => {
  saveTargets.set('content://single-320k', dlFile1)
  return 'content://single-320k'
}
ui.onMessage = ({ message, options }) => {
  if (options.title === '选择歌曲') {
    const buttons = (options.buttons ?? []).map((b) => b.text)
    assert.ok(buttons.includes('1'), 'selection dialog should have numbered buttons')
    console.log('[harness] selection dialog:\n' + message)
    return buttons.indexOf('1')
  }
  lastModal = { message, title: options.title }
  return 0
}
t0 = Date.now()
await api.command.executeCommand('music-downloader:downloadSong', [])
console.log(`[harness] single download done in ${Date.now() - t0}ms ->`, lastModal.title, '|', lastModal.message)
const stat1 = await fs.stat(dlFile1)
const head1 = (await fs.readFile(dlFile1)).subarray(0, 4)
console.log('[harness] file size:', (stat1.size / 1024 / 1024).toFixed(2), 'MB, head:', head1.toString('hex'), JSON.stringify(head1.toString('latin1')))
assert.ok(stat1.size > 500 * 1024, 'downloaded file should be a real audio file')
assert.ok(lastModal.title === '下载完成', 'should finish with success dialog')

// 5) 通过歌曲 ID 下载 flac
await configuration.setConfigs({ quality: 'flac' })
const dlFile2 = path.join(dlDir, 'single-flac.flac')
ui.onInput = () => 'https://music.163.com/song?id=186016'
ui.onSave = () => {
  saveTargets.set('content://single-flac', dlFile2)
  return 'content://single-flac'
}
t0 = Date.now()
await api.command.executeCommand('music-downloader:downloadSong', [])
console.log(`[harness] flac download done in ${Date.now() - t0}ms ->`, lastModal.title, '|', lastModal.message)
const stat2 = await fs.stat(dlFile2)
const head2 = (await fs.readFile(dlFile2)).subarray(0, 4)
console.log('[harness] flac size:', (stat2.size / 1024 / 1024).toFixed(2), 'MB, magic:', JSON.stringify(head2.toString('latin1')))
assert.equal(head2.toString('latin1'), 'fLaC')
assert.ok(lastModal.title === '下载完成')

// 6) 批量下载（关键词 + ID，128k 提速）
await configuration.setConfigs({ quality: '128k' })
const dlDir2 = path.join(tmpRoot, 'downloads-batch')
await fs.mkdir(dlDir2, { recursive: true })
ui.onInput = () => '稻香 - 周杰伦; https://music.163.com/song?id=186016'
ui.onSave = () => {
  saveTargets.set('content://batch-dir', dlDir2)
  return 'content://batch-dir'
}
ui.onMessage = ({ message, options }) => {
  lastModal = { message, title: options.title }
  return 0
}
t0 = Date.now()
await api.command.executeCommand('music-downloader:downloadSongs', [])
const batchFiles = (await fs.readdir(dlDir2)).filter((f) => /\.(mp3|flac)$/i.test(f))
console.log(`[harness] batch done in ${Date.now() - t0}ms ->`, lastModal.title, '|', lastModal.message.replace(/\n/g, ' / '))
console.log('[harness] batch files:', batchFiles.join(', '))
assert.equal(batchFiles.length, 2)
assert.ok(lastModal.message.includes('成功 2 首'))

// 7) 取消输入不应报错
ui.onInput = () => {
  throw new Error('canceled')
}
await api.command.executeCommand('music-downloader:downloadSong', [])
console.log('[harness] cancel flow ok')

// 8) 列表下载按钮：downloadMusic(musicInfo, quality) 直接写入默认目录（downloadDir 未设置时用默认值）
const origUserProfile = process.env.USERPROFILE
process.env.USERPROFILE = tmpRoot
const dlDefaultDir = path.join(tmpRoot, 'Music', 'AnyListen')
const listMusicInfo = {
  id: 'wy_186016',
  name: '晴天',
  singer: '周杰伦',
  interval: '04:29',
  isLocal: false,
  meta: {
    musicId: '186016',
    albumName: '叶惠美',
    albumId: '18905',
    picUrl: null,
    source: 'wy',
    createTime: 1,
    updateTime: 1,
    posTime: 1,
    qualitys: {
      '128k': { sizeStr: '4.1MB' },
      '320k': { sizeStr: '10.3MB' },
      flac: { sizeStr: '32.5MB' },
    },
  },
}
delete configStore.downloadDir
configStore.quality = '128k'
t0 = Date.now()
const res8 = await api.command.executeCommand('music-downloader:downloadMusic', listMusicInfo, '320k')
console.log(`[harness] downloadMusic(320k) done in ${Date.now() - t0}ms ->`, JSON.stringify(res8))
assert.equal(res8.quality, '320k', 'downloadMusic should honor the chosen quality')
assert.ok(res8.fileName.startsWith('晴天 - 周杰伦.') && res8.path.startsWith(dlDefaultDir), 'should be saved into the default folder')
assert.ok(res8.fileName.endsWith('.mp3'))
const stat8 = await fs.stat(res8.path)
assert.ok(stat8.size > 500 * 1024, 'downloadMusic should write a real audio file')
console.log('[harness] default dir resolved:', dlDefaultDir, 'file size:', (stat8.size / 1024 / 1024).toFixed(2), 'MB')
process.env.USERPROFILE = origUserProfile
await fs.rm(dlDefaultDir, { recursive: true, force: true })

// 8b) 宿主实际调用方式：参数数组整体作为唯一实参传入
process.env.USERPROFILE = tmpRoot
const res8b = await api.command.executeCommand('music-downloader:downloadMusic', [listMusicInfo, '128k'])
console.log('[harness] downloadMusic(wrapped args) ->', JSON.stringify(res8b))
assert.equal(res8b.quality, '128k', 'wrapped args should still honor the chosen quality')
assert.ok(res8b.path.startsWith(dlDefaultDir), 'wrapped args should be saved into the default folder')
assert.ok((await fs.stat(res8b.path)).size > 200 * 1024)
await fs.rm(dlDefaultDir, { recursive: true, force: true })

// 8c) 批量下载临时指定的文件夹：写入该文件夹，不改默认下载目录
const batchPickDir = path.join(tmpRoot, 'picked-batch-folder', '音乐')
const res8c = await api.command.executeCommand('music-downloader:downloadMusic', [listMusicInfo, '128k', batchPickDir])
console.log('[harness] downloadMusic(batch picked dir) ->', JSON.stringify(res8c))
assert.ok(res8c.path.startsWith(batchPickDir), 'explicit dir should override the default download folder')
assert.ok((await fs.stat(res8c.path)).size > 200 * 1024)
assert.equal(configStore.downloadDir, undefined, 'explicit dir must not touch the default download folder setting')
await fs.rm(path.join(tmpRoot, 'picked-batch-folder'), { recursive: true, force: true })

// 8d) 后台队列进度：带 taskId 下载后可通过 downloadProgress 查询到完成状态
const progressTaskId = 'e2e-task-1'
const progressDir = path.join(tmpRoot, 'progress-dir')
const res8d = await api.command.executeCommand('music-downloader:downloadMusic', [listMusicInfo, '128k', progressDir, progressTaskId])
const prog8d = await api.command.executeCommand('music-downloader:downloadProgress', [progressTaskId])
const prog8dDirect = await api.command.executeCommand('music-downloader:downloadProgress', progressTaskId)
console.log('[harness] downloadMusic(with taskId) ->', JSON.stringify(res8d), 'progress ->', JSON.stringify(prog8d))
assert.equal(res8d.quality, '128k')
assert.equal((await fs.stat(res8d.path)).size > 200 * 1024, true)
assert.ok(prog8d && prog8d.phase === 'done' && prog8d.progress === 100, 'downloadProgress should report done after completion')
assert.ok(prog8dDirect && prog8dDirect.phase === 'done', 'downloadProgress should accept a plain taskId too')
assert.ok(res8d.path.startsWith(progressDir), 'nested target folder should be created automatically')
await fs.rm(progressDir, { recursive: true, force: true })

// 8e) 取消/暂停：cancelDownload 应能中止进行中的下载，并可重新下载
const cancelTaskId = 'e2e-cancel-1'
const cancelDir = path.join(tmpRoot, 'cancel-dir')
const cancelPromise = api.command.executeCommand('music-downloader:downloadMusic', [listMusicInfo, '128k', cancelDir, cancelTaskId])
await sleep(15)
const cancelRes = await api.command.executeCommand('music-downloader:cancelDownload', [cancelTaskId])
assert.equal(cancelRes, true, 'cancelDownload should return true')
let cancelRejected = false
try {
  await cancelPromise
} catch (error) {
  cancelRejected = true
  assert.ok(/__ALX_PAUSED__/.test(String(error.message)), 'canceled download should reject with pause marker')
}
console.log('[harness] cancel test: rejected =', cancelRejected)
const prog8ePaused = await api.command.executeCommand('music-downloader:downloadProgress', [cancelTaskId])
assert.ok(cancelRejected || (prog8ePaused && prog8ePaused.phase === 'done'), 'canceled task should stop before completion or finish very quickly')
// 重新下载同一任务 ID 应能重置取消标记并正常完成
const res8e = await api.command.executeCommand('music-downloader:downloadMusic', [listMusicInfo, '128k', cancelDir, cancelTaskId])
assert.equal(res8e.quality, '128k')
assert.ok((await fs.stat(res8e.path)).size > 200 * 1024)
await fs.rm(cancelDir, { recursive: true, force: true })
process.env.USERPROFILE = origUserProfile

// 9) 自定义 downloadDir + 没有 musicId 的兜底（走网易云搜索补全）
const dlCustomDir = path.join(tmpRoot, 'downloads-custom')
configStore.downloadDir = dlCustomDir
const listMusicInfoNoId = {
  id: '',
  name: '晴天',
  singer: '周杰伦',
  interval: null,
  isLocal: false,
  meta: { musicId: '', albumName: '', source: 'wy' },
}
t0 = Date.now()
const res9 = await api.command.executeCommand('music-downloader:downloadMusic', listMusicInfoNoId, '128k')
console.log(`[harness] downloadMusic(no id, 128k) done in ${Date.now() - t0}ms ->`, JSON.stringify(res9))
assert.equal(res9.quality, '128k')
assert.ok(res9.path.startsWith(dlCustomDir), 'should be saved into the configured folder')
assert.ok(res9.fileName.startsWith('晴天'), 'fallback search should fill the song')
const stat9 = await fs.stat(res9.path)
assert.ok(stat9.size > 200 * 1024)
console.log('[harness] custom dir file:', res9.fileName, (stat9.size / 1024 / 1024).toFixed(2), 'MB')

// 10) 未启用扩展（命令不存在）时调用应明确报错
await assert.rejects(async () => api.command.executeCommand('music-downloader:noSuchCommand', []), /not found/)

console.log('\nALL E2E CHECKS PASSED')
if (process.env.E2E_LOG) console.log(logLines.map((l) => l.join(' ')).join('\n'))
process.exit(0)