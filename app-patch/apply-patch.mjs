#!/usr/bin/env node
// 给 Any Listen 的界面补上「歌曲列表下载按钮 + 音质选择弹窗」，并让扩展可以写入任意下载目录。
// 用法：
//   node app-patch/apply-patch.mjs            打补丁（默认路径 D:\ruanjian\lxmusic\anylisten\any-listen，可用 --app=<dir> 指定）
//   node app-patch/apply-patch.mjs --check    查看补丁状态
//   node app-patch/apply-patch.mjs --revert   还原（恢复备份的 app.asar）
// 运行前必须先完全退出 Any Listen。

import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const asar = require('@electron/asar')

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ASSETS = path.join(__dirname, 'assets')
const DEFAULT_APP_DIR = 'D:\\ruanjian\\lxmusic\\anylisten\\any-listen'
const MARKER = '/*alx:download-dir*/'
const ISOLATE_MARKER = '/*alx:isolate-limit*/'
const ISOLATE_OLD = 'const MAX_ISOLATE_CONTEXTS = 5;'
const ISOLATE_NEW = 'const MAX_ISOLATE_CONTEXTS = 20; ' + ISOLATE_MARKER
const HTML_TAG = '<!--alx-dl-->'
const WORKER_REL = 'dist/electron/extension-service.worker.js'
const VIEW_DIR_REL = 'dist/view-main'

const args = process.argv.slice(2)
const hasFlag = (name) => args.includes(name)
const getOpt = (name, fallback) => {
  const hit = args.find((item) => item.startsWith(name + '='))
  return hit ? hit.slice(name.length + 1) : fallback
}

const appDir = path.resolve(getOpt('--app', process.env.ANY_LISTEN_DIR || DEFAULT_APP_DIR))
const asarPath = path.join(appDir, 'resources', 'app.asar')
const backupPath = asarPath + '.alx-bak'

const fail = (message) => {
  console.error('出错：' + message)
  process.exit(1)
}

const isAppRunning = () => {
  if (process.platform !== 'win32') return false
  try {
    const out = execFileSync('tasklist', ['/FI', 'IMAGENAME eq any-listen.exe', '/NH'], { encoding: 'utf8' })
    return /any-listen\.exe/i.test(out)
  } catch {
    return false
  }
}

// @electron/asar 的 extractFile 在 Windows 上要求路径用反斜杠分隔
const readAsarText = (relPath) => {
  try {
    const buf = asar.extractFile(asarPath, relPath.split('/').join(path.sep))
    return Buffer.isBuffer(buf) ? buf.toString('utf8') : String(buf)
  } catch {
    return ''
  }
}

const getState = () => {
  const html = readAsarText(`${VIEW_DIR_REL}/index.html`)
  const worker = readAsarText(WORKER_REL)
  return {
    htmlPatched: html.includes(HTML_TAG),
    workerPatched: worker.includes(MARKER),
    isolatePatched: worker.includes(ISOLATE_MARKER),
    workerFound: worker.length > 0,
  }
}

const PATCH_LINE_HEAD_OLD = [
  '\t\t\tlet rawPath = saveDirs?.get(dir);',
  '\t\t\tif (!rawPath) throw new Error("Not Allowed to access this file");',
].join('\n')

const PATCH_LINE_HEAD_NEW = [
  '\t\t\tlet rawPath = saveDirs?.get(dir);',
  '\t\t\t/*alx:download-dir*/ if (!rawPath && typeof dir === "string") { const alxDir = dir.replace(/^~(?=$|[\\\\/])/, process.env.USERPROFILE || process.env.HOME || "~").replace(/%([^%]+)%/g, (m, k) => process.env[k] || m); if (/^(?:[a-zA-Z]:[\\\\/]|\\\\\\\\|\\/)/.test(alxDir)) rawPath = alxDir; }',
  '\t\t\tif (!rawPath) throw new Error("Not Allowed to access this file");',
].join('\n')

const PATCH_WRITE_OLD = '\t\t\tawait require_tools.writeFile(path, encoding == "utf-8" ? content : Buffer.from(content, "base64"));'
const PATCH_WRITE_NEW = [
  '\t\t\t/*alx:download-dir*/ await node_fs_promises.default.mkdir(require_tools.dirname(path), { recursive: true }).catch(() => {});',
  PATCH_WRITE_OLD,
].join('\n')

// 让扩展的 app.showOpenDialog 支持 defaultPath（记住上次导入音源的目录）
const OPEN_BOX_MARKER = '/*alx:open-default-path*/'
const OPEN_BOX_OLD = 's=await Sl({title:`${n.title} (${i})`,filters:o,properties:a})'
const OPEN_BOX_NEW = 's=await Sl({' + OPEN_BOX_MARKER + 'title:`${n.title} (${i})`,defaultPath:n.defaultPath||void 0,filters:o,properties:a})'

const countOccurrences = (text, sub) => text.split(sub).length - 1

const patchWorker = (worker) => {
  if (countOccurrences(worker, PATCH_LINE_HEAD_OLD) !== 1) throw new Error('扩展服务代码结构与当前 Any Listen 版本不匹配（writeSaveBoxFile）')
  if (countOccurrences(worker, PATCH_WRITE_OLD) !== 1) throw new Error('扩展服务代码结构与当前 Any Listen 版本不匹配（writeFile）')
  let next = worker.replace(PATCH_LINE_HEAD_OLD, PATCH_LINE_HEAD_NEW).replace(PATCH_WRITE_OLD, PATCH_WRITE_NEW)
  if (!next.includes(ISOLATE_MARKER)) {
    if (countOccurrences(next, ISOLATE_OLD) !== 1) throw new Error('扩展服务代码结构与当前 Any Listen 版本不匹配（MAX_ISOLATE_CONTEXTS）')
    next = next.replace(ISOLATE_OLD, ISOLATE_NEW)
  }
  return next
}

const patchViewMainOpenDialog = async (viewDir) => {
  const names = (await fsp.readdir(viewDir)).filter((name) => name.endsWith('.js'))
  let found = 0
  let patched = 0
  for (const name of names) {
    const file = path.join(viewDir, name)
    let text = await fsp.readFile(file, 'utf8')
    if (text.includes(OPEN_BOX_MARKER)) {
      found++
      patched++
      continue
    }
    if (!text.includes(OPEN_BOX_OLD)) continue
    found++
    text = text.replace(OPEN_BOX_OLD, OPEN_BOX_NEW)
    await fsp.writeFile(file, text, 'utf8')
    patched++
  }
  if (!found) throw new Error('未找到扩展打开对话框代码，无法注入“记住上次音源目录”补丁（Any Listen 版本可能已变化）')
  return patched
}

const apply = async () => {
  if (!fs.existsSync(asarPath)) fail(`找不到 ${asarPath}，请用 --app=<Any Listen 安装目录> 指定`)
  if (isAppRunning() && !hasFlag('--force')) {
    fail('Any Listen 正在运行，请先从托盘图标完全退出后再执行（已确认在运行时可加 --force，打完后立即重启 Any Listen）')
  }

  const state = getState()
  if (state.htmlPatched && state.workerPatched && state.isolatePatched) {
    console.log('补丁已存在，从原始备份重新写入补丁和界面资源…')
    if (!fs.existsSync(backupPath)) fail(`找不到原始备份 ${backupPath}，无法刷新补丁`)
  } else if (!state.htmlPatched && fs.existsSync(backupPath)) {
    // 应用更新过，旧备份已失效，换成当前版本的原始包
    await fsp.copyFile(asarPath, backupPath)
  } else if (!fs.existsSync(backupPath)) {
    await fsp.copyFile(asarPath, backupPath)
    console.log('已备份原 app.asar ->', backupPath)
  }

  const workDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'alx-patch-'))
  try {
    asar.extractAll(fs.existsSync(backupPath) ? backupPath : asarPath, workDir)

    const viewDir = path.join(workDir, VIEW_DIR_REL)
    const htmlPath = path.join(viewDir, 'index.html')
    let html = await fsp.readFile(htmlPath, 'utf8')
    if (!html.includes(HTML_TAG)) {
      if (!html.includes('</body>')) throw new Error('index.html 结构不符合预期，未找到 </body>')
      html = html.replace('</body>', `<link rel="stylesheet" href="./alx-dl.css">\n<script src="./alx-dl.js"></script>${HTML_TAG}</body>`)
      await fsp.writeFile(htmlPath, html, 'utf8')
    }
    await fsp.copyFile(path.join(ASSETS, 'alx-dl.js'), path.join(viewDir, 'alx-dl.js'))
    await fsp.copyFile(path.join(ASSETS, 'alx-dl.css'), path.join(viewDir, 'alx-dl.css'))

    const workerPath = path.join(workDir, WORKER_REL)
    const worker = await fsp.readFile(workerPath, 'utf8')
    if (!worker.includes(MARKER) || !worker.includes(ISOLATE_MARKER)) {
      await fsp.writeFile(workerPath, patchWorker(worker), 'utf8')
    }
    await patchViewMainOpenDialog(viewDir)

    const outAsar = asarPath + '.alx-new'
    await asar.createPackage(workDir, outAsar)
    await fsp.rename(outAsar, asarPath)
    console.log('补丁已写入：', asarPath)
    console.log('重新启动 Any Listen 即可看到歌曲列表里的下载按钮。')
    console.log('扩展「音乐下载器」仍需安装并启用（扩展页 → 从 ALIX 安装…）。')
  } finally {
    await fsp.rm(workDir, { recursive: true, force: true })
  }
}

const revert = async () => {
  if (!fs.existsSync(backupPath)) fail(`找不到备份 ${backupPath}，无法还原`)
  if (isAppRunning()) fail('Any Listen 正在运行，请先从托盘图标完全退出后再执行')
  await fsp.copyFile(backupPath, asarPath)
  await fsp.rm(backupPath, { force: true })
  console.log('已还原为打补丁前的 app.asar。')
}

const assetsSynced = () => {
  try {
    return fs.readFileSync(path.join(ASSETS, 'alx-dl.js')).equals(asar.extractFile(asarPath, path.join(VIEW_DIR_REL, 'alx-dl.js'))) &&
      fs.readFileSync(path.join(ASSETS, 'alx-dl.css')).equals(asar.extractFile(asarPath, path.join(VIEW_DIR_REL, 'alx-dl.css')))
  } catch {
    return false
  }
}

const check = () => {
  if (!fs.existsSync(asarPath)) fail(`找不到 ${asarPath}`)
  const state = getState()
  console.log('应用目录：', appDir)
  console.log('界面注入：', state.htmlPatched ? '已打补丁' : '未打补丁')
  console.log('目录写入补丁：', state.workerPatched ? '已打补丁' : '未打补丁')
  console.log('音源上下文上限：', state.isolatePatched ? '已提升到 20' : '未打补丁（仍为 5）')
  console.log('界面资源同步：', state.htmlPatched ? (assetsSynced() ? '一致' : '已过期，重新运行本脚本刷新') : '-')
  console.log('原始备份：', fs.existsSync(backupPath) ? backupPath : '无')
  console.log('进程状态：', isAppRunning() ? 'Any Listen 正在运行' : 'Any Listen 未运行')
}

if (hasFlag('--check')) check()
else if (hasFlag('--revert')) await revert()
else await apply()